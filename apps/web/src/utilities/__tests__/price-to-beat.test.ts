import { describe, expect, it } from "vitest";
import { priceToBeat } from "../price-to-beat";

describe("priceToBeat", () => {
  it("is the list price when nobody holds the spot", () => {
    expect(priceToBeat({ listPrice: 5000, holderPrice: null }, 1)).toBe(5000);
  });

  it("adds the minimum raise to the holder price", () => {
    expect(priceToBeat({ listPrice: 5000, holderPrice: 10000 }, 1)).toBe(10001);
  });
});
