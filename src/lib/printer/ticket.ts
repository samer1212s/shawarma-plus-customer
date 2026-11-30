import type { Order, PrinterSettings } from "../types";
import { formatILS, lineTotal } from "../order-logic";

// A single combined receipt is used by both cashier and kitchen.
export type TicketRow =
  | { kind: "title"; text: string }
  | { kind: "big"; text: string }
  | { kind: "text"; text: string; muted?: boolean }
  | { kind: "item"; qty: number; name: string; unitPrice: number; total: number }
  | { kind: "note"; text: string }
  | { kind: "rule" };

export function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString("ar-EG-u-nu-latn", { dateStyle: "short", timeStyle: "short" });
}

export function buildTicket(order: Order, s: PrinterSettings, opts: { reprint?: boolean } = {}): TicketRow[] {
  const rows: TicketRow[] = [
    { kind: "title", text: s.restaurantName },
    { kind: "big", text: "فاتورة الطلب" },
    { kind: "text", text: `رقم الطلب: #${order.number}` },
    { kind: "text", text: `التاريخ: ${new Date(order.createdAt).toLocaleDateString("ar-EG-u-nu-latn")}` },
    { kind: "text", text: `الوقت: ${new Date(order.createdAt).toLocaleTimeString("ar-EG-u-nu-latn", { hour: "2-digit", minute: "2-digit" })}` },
  ];
  if (opts.reprint) rows.push({ kind: "text", text: "نسخة إعادة طباعة" });
  rows.push({ kind: "rule" });
  rows.push({ kind: "big", text: "البيان                 الكمية                 السعر" });
  rows.push({ kind: "rule" });
  for (const l of order.lines) {
    rows.push({ kind: "item", qty: l.qty, name: l.name, unitPrice: l.price, total: lineTotal(l) });
    if (l.note.trim()) rows.push({ kind: "note", text: `ملاحظة: ${l.note.trim()}` });
  }
  rows.push({ kind: "rule" });
  if (order.note) rows.push({ kind: "note", text: `ملاحظة الطلب: ${order.note}` });
  rows.push({ kind: "big", text: `الإجمالي: ${formatILS(order.total)}` });
  rows.push({ kind: "rule" });
  rows.push({ kind: "big", text: "♥ شكراً لزيارتكم ♥" });
  // Print contact details as two separate, readable lines at the very bottom.
  const contactParts = (s.footerText || "").split(/\s*[|\n]\s*/).map((v) => v.trim()).filter(Boolean);
  if (contactParts.length >= 2) {
    rows.push({ kind: "text", text: `العنوان: ${contactParts[0]}` });
    rows.push({ kind: "text", text: `هاتف: ${contactParts.slice(1).join(" | ")}` });
  } else if (contactParts.length === 1) {
    rows.push({ kind: "text", text: contactParts[0] });
  } else {
    rows.push({ kind: "text", text: "نتمنى لكم وجبة شهية" });
  }
  return rows;
}

const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] ?? c);

export function ticketHtml(rows: TicketRow[], paperWidth: 58 | 80) {
  const body = rows.map((r) => {
    switch (r.kind) {
      case "title": return `<img class="brand-logo" src="/receipt-logo.png" alt="Shawarma & Pizza Plus ++" />`;
      case "big":
        if (r.text.startsWith("البيان")) return `<div class="columns"><b>البيان</b><b>الكمية</b><b>السعر</b></div>`;
        if (r.text.startsWith("الإجمالي")) return `<h2 class="total">${esc(r.text)}</h2>`;
        return `<h2>${esc(r.text)}</h2>`;
      case "text": return `<p class="c">${esc(r.text)}</p>`;
      case "item": return `<div class="it"><span class="name">${esc(r.name)}</span><b class="qty">${r.qty}</b><b class="price">${esc(formatILS(r.total))}</b></div>`;
      case "note": return `<p class="n">${esc(r.text)}</p>`;
      case "rule": return `<hr/>`;
    }
  }).join("");
  return `<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><style>
@page{size:${paperWidth}mm auto;margin:2mm}
*{box-sizing:border-box}body{font-family:Tahoma,Arial,sans-serif;width:${paperWidth - 6}mm;margin:0 auto;color:#000;font-weight:700}
.brand-logo{display:block;width:100%;height:auto;max-height:none;object-fit:contain;margin:2px auto 5px}
h2,.columns{font-size:${paperWidth===80?18:14}px;text-align:center;margin:8px 0;padding:6px 3px;background:#000000;color:#ffffff;border:1px solid #000000;border-radius:5px;font-weight:900;text-shadow:0 0 0 #ffffff}
h2.total{font-size:${paperWidth===80?22:17}px}
.c{text-align:center;margin:3px 0;font-size:12px;font-weight:700}
.columns{display:grid;grid-template-columns:1fr 1fr 1fr;gap:2px}
.it{display:grid;grid-template-columns:minmax(0,1fr) 2.5em 5.5em;gap:4px;align-items:start;font-size:${paperWidth===80?14:11}px;font-weight:800;margin:7px 0}
.name{text-align:right}.qty{text-align:center}.price{text-align:left;white-space:nowrap}
.n{margin:3px 0 6px;padding:5px 6px;border:1px dashed #000;font-size:${paperWidth===80?13:10}px;font-weight:800}
hr{border:0;border-top:1px dashed #000;margin:7px 0}
</style></head><body>${body}</body></html>`;
}

/** Render a branded, high-contrast receipt for 80/58mm ESC/POS printers. */
export async function renderTicketCanvas(rows: TicketRow[], paperWidth: 58 | 80): Promise<HTMLCanvasElement> {
  const width = paperWidth === 80 ? 576 : 384;
  const pad = paperWidth === 80 ? 22 : 14;
  const max = width - pad * 2;
  const font = "Tahoma, Arial, sans-serif";
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("تعذر تجهيز صورة الفاتورة");

  type Op =
    | { type: "logo"; height: number }
    | { type: "text"; text: string; size: number; bold?: boolean; gap?: number }
    | { type: "bar"; text: string; size: number }
    | { type: "rule"; gap: number }
    | { type: "item"; name: string; qty: number; total: string }
    | { type: "note"; text: string };
  const ops: Op[] = [];
  const addWrapped = (text: string, size: number, bold = false, gap = 5, type: "text" | "note" = "text") => {
    ctx.font = `${bold ? "bold " : ""}${size}px ${font}`;
    const words = text.split(/\s+/).filter(Boolean);
    let line = "";
    const lines: string[] = [];
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(candidate).width > max) {
        lines.push(line);
        line = word;
      } else line = candidate;
    }
    if (line) lines.push(line);
    for (const value of lines) ops.push({ type, text: value, size, bold, gap });
  };

  // Brand masthead and receipt heading.
  const title = rows.find((r) => r.kind === "title");
  const bigRows = rows.filter((r) => r.kind === "big");
  const allTextRows = rows.filter((r) => r.kind === "text");
  const footerRows = allTextRows.filter((r) => r.text.startsWith("العنوان:") || r.text.startsWith("هاتف:"));
  const infoRows = allTextRows.filter((r) => !footerRows.includes(r));
  const itemRows = rows.filter((r) => r.kind === "item");
  const noteRows = rows.filter((r) => r.kind === "note");
  if (title?.kind === "title") {
    // Branded illustrated masthead inspired by the supplied receipt reference.
    // It is drawn as raster artwork so it prints consistently on ESC/POS printers.
    ops.push({ type: "logo", height: paperWidth === 80 ? 280 : 188 });
  }
  const heading = bigRows.find((r) => r.text.includes("فاتورة الطلب"));
  if (heading) ops.push({ type: "bar", text: "فاتورة الطلب", size: paperWidth === 80 ? 29 : 22 });

  for (const r of infoRows) addWrapped(r.text, paperWidth === 80 ? 19 : 15, true, 3);
  ops.push({ type: "rule", gap: 13 });
  ops.push({ type: "bar", text: "البيان                         الكمية                         السعر", size: paperWidth === 80 ? 20 : 15 });
  ops.push({ type: "rule", gap: 8 });

  for (const r of itemRows) {
    if (r.kind !== "item") continue;
    ops.push({ type: "item", name: r.name, qty: r.qty, total: formatILS(r.total) });
  }

  const orderNote = noteRows.find((r) => r.kind === "note" && r.text.startsWith("ملاحظة الطلب:"));
  const lineNotes = noteRows.filter((r) => r !== orderNote);
  if (lineNotes.length || orderNote) {
    ops.push({ type: "rule", gap: 8 });
    ops.push({ type: "bar", text: "ملاحظات الطلب", size: paperWidth === 80 ? 20 : 16 });
    for (const r of [...lineNotes, ...(orderNote ? [orderNote] : [])]) {
      if (r.kind === "note") addWrapped(r.text, paperWidth === 80 ? 19 : 15, true, 5, "note");
    }
  }

  ops.push({ type: "rule", gap: 12 });
  const total = bigRows.find((r) => r.text.startsWith("الإجمالي:"));
  if (total) ops.push({ type: "bar", text: total.text, size: paperWidth === 80 ? 27 : 21 });
  ops.push({ type: "rule", gap: 10 });
  ops.push({ type: "bar", text: "♥  شكراً لزيارتكم  ♥", size: paperWidth === 80 ? 25 : 19 });
  if (footerRows.length) {
    ops.push({ type: "rule", gap: 8 });
    for (const r of footerRows) addWrapped(r.text, paperWidth === 80 ? 20 : 16, true, 5);
  } else {
    const footer = allTextRows[allTextRows.length - 1];
    if (footer) addWrapped(footer.text, paperWidth === 80 ? 17 : 14, true, 4);
  }

  const height = pad * 2 + ops.reduce((sum, op) => {
    if (op.type === "rule") return sum + op.gap + 2;
    if (op.type === "logo") return sum + op.height + 8;
    if (op.type === "bar") return sum + op.size * 1.65 + 16;
    if (op.type === "item") return sum + (paperWidth === 80 ? 43 : 34);
    return sum + op.size * 1.55 + (op.gap ?? 0);
  }, 0) + 12;
  canvas.width = width;
  canvas.height = Math.ceil(height);
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, width, canvas.height);
  ctx.textBaseline = "middle";
  ctx.direction = "rtl";

  let y = pad;
  for (const op of ops) {
    if (op.type === "logo") {
      const logo = new Image();
      logo.src = "/receipt-logo.png";
      try { await logo.decode(); } catch { /* fallback below */ }
      if (logo.complete && logo.naturalWidth > 0) ctx.drawImage(logo, pad, y, max, op.height);
      else {
        ctx.fillStyle = "#000"; ctx.textAlign = "center";
        ctx.font = `bold ${paperWidth === 80 ? 30 : 23}px ${font}`;
        ctx.fillText(title?.kind === "title" ? title.text : "شورما وبيتزا بلس ++", width / 2, y + op.height / 2, max);
      }
      y += op.height + 8;
      continue;
    }
    if (op.type === "rule") {
      ctx.fillStyle = "#000";
      ctx.setLineDash([7, 6]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pad, y + op.gap / 2);
      ctx.lineTo(width - pad, y + op.gap / 2);
      ctx.stroke();
      ctx.setLineDash([]);
      y += op.gap + 2;
      continue;
    }
    if (op.type === "bar") {
      const h = op.size * 1.65 + 10;
      ctx.fillStyle = "#000000";
      ctx.beginPath();
      ctx.roundRect(pad, y, max, h, 9);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = `900 ${op.size}px ${font}`;
      ctx.textAlign = "center";
      ctx.fillText(op.text, width / 2, y + h / 2, max - 18);
      y += h + 6;
      continue;
    }
    if (op.type === "item") {
      const h = paperWidth === 80 ? 43 : 34;
      ctx.fillStyle = "#000";
      ctx.font = `bold ${paperWidth === 80 ? 23 : 18}px ${font}`;
      ctx.textAlign = "right";
      ctx.fillText(op.name, width - pad, y + h / 2, width * 0.55);
      ctx.textAlign = "center";
      ctx.fillText(String(op.qty), width * 0.53, y + h / 2, width * 0.12);
      ctx.textAlign = "left";
      ctx.fillText(op.total, pad, y + h / 2, width * 0.28);
      y += h;
      continue;
    }
    ctx.fillStyle = "#000";
    ctx.font = `${op.bold ? "bold " : ""}${op.size}px ${font}`;
    ctx.textAlign = "center";
    ctx.fillText(op.text, width / 2, y + op.size * 0.7, max - 8);
    y += op.size * 1.55 + (op.gap ?? 0);
  }
  return canvas;
}
