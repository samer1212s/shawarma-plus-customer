import type { Order, PrinterSettings } from "../types";
import { getNativePrinter } from "./bridge";
import { canvasToEscPos, testPageEscPos, toBase64 } from "./escpos";
import { buildTicket, renderTicketCanvas, ticketHtml, type TicketRow } from "./ticket";

export type PrintResult = { ok: true; via: "native" | "browser" } | { ok: false; error: string };

const isValidIp = (ip: string) => /^(\d{1,3})(\.\d{1,3}){3}$/.test(ip) && ip.split(".").every((p) => Number(p) <= 255);
export { isValidIp };

/** Browser fallback: the OS print dialog (AirPrint on iPhone, Android print service / vendor app). */
function browserPrint(rows: TicketRow[], s: PrinterSettings): Promise<PrintResult> {
  return new Promise((resolve) => {
    const iframe = document.createElement("iframe");
    iframe.setAttribute("aria-hidden", "true");
    iframe.style.cssText = "position:fixed;width:0;height:0;border:0;left:0;bottom:0";
    document.body.appendChild(iframe);
    const doc = iframe.contentDocument;
    const win = iframe.contentWindow;
    if (!doc || !win) { iframe.remove(); resolve({ ok: false, error: "تعذر فتح نافذة الطباعة" }); return; }
    doc.open();
    doc.write(ticketHtml(rows, s.paperWidth));
    doc.close();
    setTimeout(() => {
      win.focus();
      win.print();
      setTimeout(() => iframe.remove(), 1000);
      resolve({ ok: true, via: "browser" });
    }, 150);
  });
}

async function nativePrint(rows: TicketRow[], s: PrinterSettings): Promise<PrintResult> {
  const plugin = getNativePrinter();
  if (!plugin) return { ok: false, error: "الجسر الأصلي غير متوفر في هذا الإصدار. استخدم طباعة المتصفح." };
  if (!isValidIp(s.ip.trim())) return { ok: false, error: "أدخل عنوان IP صالح للطابعة في الإعدادات" };
  if (!Number.isInteger(s.port) || s.port < 1 || s.port > 65535)
    return { ok: false, error: "رقم المنفذ يجب أن يكون بين 1 و65535" };
  const bytes = canvasToEscPos(await renderTicketCanvas(rows, s.paperWidth), s.copies);
  const r = await plugin.printRaw({ ip: s.ip.trim(), port: s.port, dataBase64: toBase64(bytes) });
  return r.ok ? { ok: true, via: "native" } : { ok: false, error: r.error ?? "فشل الإرسال للطابعة" };
}

export async function printOrder(order: Order, s: PrinterSettings, opts: { reprint?: boolean } = {}): Promise<PrintResult> {
  const rows = buildTicket(order, s, opts);
  try {
    // In the Android/iOS app, prefer the native LAN socket whenever the
    // ThermalPrinter bridge is installed. This also fixes old saved settings
    // (localStorage) that may still say "browser" after an app update.
    const nativeAvailable = !!getNativePrinter();
    return nativeAvailable
      ? await nativePrint(rows, s)
      : s.mode === "browser"
        ? await browserPrint(rows, s)
        : { ok: false, error: "إضافة الطباعة المباشرة غير موجودة في التطبيق. أعد بناء نسخة Android مع إضافة ThermalPrinter." };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "خطأ غير معروف" };
  }
}

export async function testConnection(s: PrinterSettings): Promise<{ ok: boolean; message: string }> {
  if (!isValidIp(s.ip)) return { ok: false, message: "عنوان IP غير صالح" };
  const plugin = getNativePrinter();
  if (!plugin)
    return { ok: false, message: "لا يمكن للمتصفح فتح اتصال TCP مباشر بالطابعة. اختبار الاتصال يعمل فقط داخل التطبيق الأصلي (Capacitor)." };
  if (!Number.isInteger(s.port) || s.port < 1 || s.port > 65535)
    return { ok: false, message: "رقم المنفذ يجب أن يكون بين 1 و65535" };
  try {
    const r = await plugin.testConnection({ ip: s.ip.trim(), port: s.port, timeoutMs: 5000 });
    return r.ok ? { ok: true, message: `تم الاتصال بـ ${s.ip.trim()}:${s.port}` } : { ok: false, message: r.error ?? "تعذر الاتصال" };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "تعذر تنفيذ اختبار الاتصال" };
  }
}

export async function printTestPage(s: PrinterSettings): Promise<PrintResult> {
  try {
    {
      const plugin = getNativePrinter();
      if (plugin) {
      if (!isValidIp(s.ip.trim())) return { ok: false, error: "عنوان IP غير صالح" };
      if (!Number.isInteger(s.port) || s.port < 1 || s.port > 65535)
        return { ok: false, error: "رقم المنفذ يجب أن يكون بين 1 و65535" };
      const r = await plugin.printRaw({ ip: s.ip.trim(), port: s.port, dataBase64: toBase64(testPageEscPos(s.printerName)) });
      return r.ok ? { ok: true, via: "native" } : { ok: false, error: r.error ?? "فشل إرسال صفحة الاختبار" };
      }
      if (s.mode === "native") return { ok: false, error: "الطباعة المباشرة غير متاحة في هذه النسخة. أعد بناء تطبيق Android مع إضافة ThermalPrinter." };
    }
    return await browserPrint(
      [
        { kind: "title", text: s.restaurantName },
        { kind: "big", text: "صفحة اختبار الطابعة" },
        { kind: "rule" },
        { kind: "item", qty: 1, name: "اختبار الخط العربي", unitPrice: 1, total: 1 },
        { kind: "note", text: "إذا ظهرت هذه الصفحة بشكل صحيح فالطابعة جاهزة" },
        { kind: "rule" },
        { kind: "text", text: "المنطقة الجنوبية - دوار المختار" },
        { kind: "text", text: "0597161413" },
      ],
      s,
    );
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "تعذر إرسال صفحة الاختبار" };
  }
}

/** Debug fallback: download the exact ESC/POS bytes for a ticket (send with any raw-print tool). */
export async function downloadEscPos(order: Order, s: PrinterSettings) {
  const bytes = canvasToEscPos(await renderTicketCanvas(buildTicket(order, s), s.paperWidth), s.copies);
  const url = URL.createObjectURL(new Blob([bytes.slice().buffer], { type: "application/octet-stream" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `order-${order.number}.bin`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
