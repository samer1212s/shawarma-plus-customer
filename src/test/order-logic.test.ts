import { describe, expect, it } from "vitest";
import { addToCart, cartTotal, nextOrderNumber } from "@/lib/order-logic";
import type { Order } from "@/lib/types";

describe("order logic", () => {
  it("numbers orders sequentially without reuse", () => {
    expect(nextOrderNumber(2, [])).toBe(3);
    expect(nextOrderNumber(0, [{ number: 7 } as Order])).toBe(8);
  });
  it("merges same item and sums total", () => {
    let c = addToCart([], { itemId: "a", name: "لفة شاورما", price: 12 }, "k1");
    c = addToCart(c, { itemId: "a", name: "لفة شاورما", price: 12 }, "k2");
    expect(c).toHaveLength(1);
    expect(cartTotal(c)).toBe(24);
  });
});
