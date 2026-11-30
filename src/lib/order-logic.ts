import type { Order, OrderLine } from "./types";

export const lineTotal = (l: OrderLine) => l.price * l.qty;
export const cartTotal = (lines: OrderLine[]) => lines.reduce((s, l) => s + lineTotal(l), 0);
export const cartCount = (lines: OrderLine[]) => lines.reduce((s, l) => s + l.qty, 0);

/** Order numbers are sequential and never reused, even after history is cleared. */
export function nextOrderNumber(last: number, orders: Order[]): number {
  const maxExisting = orders.reduce((m, o) => Math.max(m, o.number), 0);
  return Math.max(last, maxExisting) + 1;
}

/** Same item + same price + no note merges into one line; a line with a note stays separate. */
export function addToCart(cart: OrderLine[], item: { itemId: string; name: string; price: number }, newKey: string): OrderLine[] {
  const i = cart.findIndex((l) => l.itemId === item.itemId && l.price === item.price && l.note === "");
  if (i >= 0) return cart.map((l, j) => (j === i ? { ...l, qty: l.qty + 1 } : l));
  return [...cart, { key: newKey, ...item, qty: 1, note: "" }];
}

export const formatILS = (n: number) => `${n.toLocaleString("ar-EG-u-nu-latn")} ₪`;
