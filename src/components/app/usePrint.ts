import { toast } from "sonner";
import { actions, getState } from "@/lib/store";
import { printOrder } from "@/lib/printer/service";
import type { Order } from "@/lib/types";

export async function printWithFeedback(order: Order, reprint = false) {
  const r = await printOrder(order, getState().settings, { reprint });
  if (r.ok) {
    actions.markPrinted(order.id);
    toast.success(r.via === "native" ? `تم إرسال الفاتورة الموحدة #${order.number} إلى ${getState().settings.ip}:${getState().settings.port}` : `فُتحت نافذة طباعة الفاتورة #${order.number} — طباعة النظام`);
  } else toast.error(r.error);
}
