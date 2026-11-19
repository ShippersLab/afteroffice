import { describe, expect, it } from "vitest";
import { formatArs } from "../format-ars";

describe("formatArs", () => {
  it("uses the dot as the thousands separator", () => {
    expect(formatArs(5000)).toBe("$5.000");
    expect(formatArs(10000)).toBe("$10.000");
  });

  it("keeps small amounts without a separator", () => {
    expect(formatArs(1001)).toBe("$1.001");
  });
});
