// Domain types. Kept framework-free so a backend sync layer can reuse them later.
export interface Category {
  id: string;
  name: string;
  sort: number;
  active?: boolean;
}

export interface MenuItem {
  id: string;
  categoryId: string;
  name: string;
  price: number;
  /** When set, staff pick one of these prices (size) when adding the item. */
  priceOptions?: number[];
  active: boolean;
  description?: string;
  imageUrl?: string | null;
}

export interface OrderLine {
  key: string;
  itemId: string;
  name: string;
  price: number;
  qty: number;
  note: string;
}

export interface Order {
  id: string;
  number: number;
  createdAt: string;
  lines: OrderLine[];
  note: string;
  total: number;
  printCount: number;
}

export type PrintMode = "browser" | "native";

export interface PrinterSettings {
  mode: PrintMode;
  printerName: string;
  ip: string;
  port: number;
  paperWidth: 58 | 80;
  copies: number;
  autoPrint: boolean;
  showTotalOnTicket: boolean;
  restaurantName: string;
  footerText: string;
}

export interface AppState {
  categories: Category[];
  items: MenuItem[];
  orders: Order[];
  cart: OrderLine[];
  cartNote: string;
  lastOrderNumber: number;
  settings: PrinterSettings;
}
