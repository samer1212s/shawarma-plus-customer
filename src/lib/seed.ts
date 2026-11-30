import type { AppState, Category, MenuItem, Order } from "./types";

const cats: [string, string][] = [
  ["shawarma", "الشاورما"],
  ["pizza", "البيتزا"],
  ["broast", "البروست والكرسبي"],
  ["pashka", "الباشكا والسلطات"],
  ["burger", "البرجر"],
  ["drinks", "المشروبات"],
  ["delivery", "التوصيل"],
];

export const seedCategories: Category[] = cats.map(([id, name], i) => ({ id, name, sort: i }));

type Row = [string, number | number[]];
const rows: Record<string, Row[]> = {
  shawarma: [
    ["لفة شاورما", 12],
    ["لفة شاورما دبل", 18],
    ["حمامة شاورما", 11],
    ["شاورما عربي", 17],
    ["شاورما عربي دبل", 27],
    ["صحن شاورما", [20, 25, 30, 35, 40]],
  ],
  pizza: [
    ["بيتزا شاورما مع خضار", 25],
    ["بيتزا شاورما", 20],
    ["بيتزا نقانق", 15],
    ["بيتزا سلامي", 18],
    ["بيتزا خضار", 15],
    ["نصف سلامي", 20],
    ["نصف دجاج", 20],
  ],
  broast: [
    ["وجبة بروست", 18],
    ["نصف وجبة بروست", 12],
    ["وجبة كرسبي", 20],
    ["نصف وجبة كرسبي", 14],
    ["حمامة بطاطا", 3],
    ["حمامة بطاطا مع قطعة دجاج", 10],
    ["صحن بطاطا", [5, 7, 10]],
    ["علبة بطاطا", 3],
    ["قطعة دجاج", 6],
    ["لودايد فرايز", 20],
    ["سنيتشل", 15],
    ["حمامة سنيتشل", 12],
  ],
  pashka: [
    ["باشكا شاورما", 18],
    ["علبة سلطة", 2],
    ["صحن سلطات", 6],
    ["علبة ثومة", 3],
  ],
  burger: [
    ["برجر 1", 15],
    ["برجر 2", 25],
  ],
  delivery: [
    ["تكسي - 10 شيكل", 10],
    ["تكسي - 15 شيكل", 15],
  ],
  drinks: [
    ["كولا 330 مل", 2],
    ["كولا لتر وربع", 4],
    ["كولا قزاز", 3],
    ["شويبس قزاز", 3],
    ["ماء كبير", 3],
    ["ماء صغير", 2],
    ["عصير كابي", 6],
    ["بلو", 4],
    ["اكس ال", 5],
  ],
};

export const seedItems: MenuItem[] = Object.entries(rows).flatMap(([categoryId, list]) =>
  list.map(([name, p], i): MenuItem => {
    const base = { id: `${categoryId}-${i + 1}`, categoryId, name, active: true };
    return Array.isArray(p) ? { ...base, price: p[0] ?? 0, priceOptions: p } : { ...base, price: p };
  }),
);

const demoOrders: Order[] = [
  {
    id: "demo-2",
    number: 2,
    createdAt: "2026-11-28T12:40:00.000Z",
    lines: [
      { key: "a", itemId: "pizza-2", name: "بيتزا شاورما", price: 20, qty: 1, note: "بدون بصل" },
      { key: "b", itemId: "drinks-2", name: "كولا لتر وربع", price: 4, qty: 1, note: "" },
    ],
    note: "طلب سفري",
    total: 24,
    printCount: 1,
  },
  {
    id: "demo-1",
    number: 1,
    createdAt: "2026-11-28T12:15:00.000Z",
    lines: [
      { key: "a", itemId: "shawarma-1", name: "لفة شاورما", price: 12, qty: 3, note: "واحدة حارة" },
      { key: "b", itemId: "shawarma-6", name: "صحن شاورما (30 ₪)", price: 30, qty: 1, note: "" },
      { key: "c", itemId: "pashka-4", name: "علبة ثومة", price: 3, qty: 2, note: "" },
    ],
    note: "",
    total: 72,
    printCount: 1,
  },
];

export function createSeedState(): AppState {
  return {
    categories: seedCategories,
    items: seedItems,
    orders: demoOrders,
    cart: [],
    cartNote: "",
    lastOrderNumber: 2,
    settings: {
      mode: "native",
      printerName: "طابعة المطبخ",
      ip: "",
      port: 9100,
      paperWidth: 80,
      copies: 1,
      autoPrint: true,
      showTotalOnTicket: false,
      restaurantName: "شورما وبيتزا بلس ++",
      footerText: "المنطقة الجنوبية - دوار المختار | 0597161413",
    },
  };
}
