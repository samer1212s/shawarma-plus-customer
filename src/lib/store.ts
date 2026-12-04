import { useSyncExternalStore } from "react";
import { createSeedState } from "./seed";
import { addToCart, cartTotal, nextOrderNumber } from "./order-logic";
import type { AppState, Category, MenuItem, Order, PrinterSettings } from "./types";

// Local-first store persisted to localStorage. All mutations go through `actions`,
// which is the seam to add backend sync later (e.g. push each change to a server queue).
const KEY = "shawarma-plus-v1";
const serverState = createSeedState();
let state: AppState = serverState;
let hydrated = false;
const listeners = new Set<() => void>();

function emit() {
  if (typeof window !== "undefined") localStorage.setItem(KEY, JSON.stringify(state));
  listeners.forEach((l) => l());
}
function set(fn: (s: AppState) => AppState) {
  state = fn(state);
  emit();
}

export function hydrateStore() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const seed = createSeedState();
      const parsed = JSON.parse(raw) as Partial<AppState>;
      // Add newly shipped default categories/items to existing installations
      // without overwriting the restaurant's own menu edits.
      const savedCategories = parsed.categories ?? seed.categories;
      const savedItems = parsed.items ?? seed.items;
      const missingCategories = seed.categories.filter((c) => !savedCategories.some((x) => x.id === c.id));
      const mergedCategories = [...savedCategories, ...missingCategories.map((c, i) => ({ ...c, sort: savedCategories.length + i }))];
      const mergedItems = [...savedItems, ...seed.items.filter((item) => !savedItems.some((x) => x.id === item.id))];
      state = {
        ...seed,
        ...parsed,
        categories: mergedCategories,
        items: mergedItems,
        settings: { ...seed.settings, ...parsed.settings },
      };
    }
  } catch {
    /* corrupted storage: keep seed */
  }
  emit();
}

export function useAppState<T>(sel: (s: AppState) => T): T {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => sel(state),
    () => sel(serverState),
  );
}
export const getState = () => state;

const uid = () => crypto.randomUUID();

export const actions = {
  addItem(item: MenuItem, price = item.price) {
    const name = item.priceOptions ? `${item.name} (${price} ₪)` : item.name;
    set((s) => ({ ...s, cart: addToCart(s.cart, { itemId: item.id, name, price }, uid()) }));
  },
  setQty(key: string, qty: number) {
    set((s) => ({
      ...s,
      cart: qty <= 0 ? s.cart.filter((l) => l.key !== key) : s.cart.map((l) => (l.key === key ? { ...l, qty } : l)),
    }));
  },
  setLineNote(key: string, note: string) {
    set((s) => ({ ...s, cart: s.cart.map((l) => (l.key === key ? { ...l, note } : l)) }));
  },
  setCartNote(cartNote: string) {
    set((s) => ({ ...s, cartNote }));
  },
  clearCart() {
    set((s) => ({ ...s, cart: [], cartNote: "" }));
  },
  submitOrder(): Order | null {
    if (state.cart.length === 0) return null;
    const number = nextOrderNumber(state.lastOrderNumber, state.orders);
    const order: Order = {
      id: uid(),
      number,
      createdAt: new Date().toISOString(),
      lines: state.cart,
      note: state.cartNote.trim(),
      total: cartTotal(state.cart),
      printCount: 0,
    };
    set((s) => ({ ...s, orders: [order, ...s.orders], cart: [], cartNote: "", lastOrderNumber: number }));
    return order;
  },
  markPrinted(id: string) {
    set((s) => ({ ...s, orders: s.orders.map((o) => (o.id === id ? { ...o, printCount: o.printCount + 1 } : o)) }));
  },
  deleteOrder(id: string) {
    set((s) => ({ ...s, orders: s.orders.filter((o) => o.id !== id) }));
  },
  upsertItem(item: Omit<MenuItem, "id"> & { id?: string }) {
    const full: MenuItem = { ...item, id: item.id ?? uid() };
    set((s) => ({
      ...s,
      items: s.items.some((i) => i.id === full.id) ? s.items.map((i) => (i.id === full.id ? full : i)) : [...s.items, full],
    }));
  },
  deleteItem(id: string) {
    set((s) => ({ ...s, items: s.items.filter((i) => i.id !== id) }));
  },
  upsertCategory(c: Omit<Category, "id" | "sort"> & { id?: string }) {
    set((s) => {
      if (c.id) return { ...s, categories: s.categories.map((x) => (x.id === c.id ? { ...x, name: c.name } : x)) };
      return { ...s, categories: [...s.categories, { id: uid(), name: c.name, sort: s.categories.length }] };
    });
  },
  deleteCategory(id: string) {
    set((s) => ({ ...s, categories: s.categories.filter((c) => c.id !== id), items: s.items.filter((i) => i.categoryId !== id) }));
  },
  moveCategory(id: string, dir: -1 | 1) {
    set((s) => {
      const list = [...s.categories].sort((a, b) => a.sort - b.sort);
      const i = list.findIndex((c) => c.id === id);
      const j = i + dir;
      const a = list[i];
      const b = list[j];
      if (!a || !b) return s;
      list[i] = b;
      list[j] = a;
      return { ...s, categories: list.map((c, k) => ({ ...c, sort: k })) };
    });
  },
  updateSettings(patch: Partial<PrinterSettings>) {
    set((s) => ({ ...s, settings: { ...s.settings, ...patch } }));
  },
  replaceMenu(categories: Category[], items: MenuItem[]) {
    set((s) => ({ ...s, categories, items }));
  },
  resetMenu() {
    const seed = createSeedState();
    set((s) => ({ ...s, categories: seed.categories, items: seed.items }));
  },
};
