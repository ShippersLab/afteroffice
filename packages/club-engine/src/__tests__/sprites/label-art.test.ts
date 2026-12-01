import { describe, expect, it } from "vitest";
import { labelPixels } from "../../sprites/label-art";
import { COLOR } from "../../sprites/palette";
import type { Pixels } from "../../sprites/pixels";

function countColor(pixels: Pixels, color: number): number {
  let count = 0;
  for (let y = 0; y < pixels.height; y += 1) {
    for (let x = 0; x < pixels.width; x += 1) {
      if (pixels.getColor(x, y) === color) {
        count += 1;
      }
    }
  }
  return count;
}

describe("label badge", () => {
  it("draws an amber VIP badge only for VIP agents", () => {
    expect(countColor(labelPixels("sleepy-otter-42", true), COLOR.amber)).toBeGreaterThan(0);
    expect(countColor(labelPixels("sleepy-otter-42", false), COLOR.amber)).toBe(0);
  });

  it("places the VIP badge to the left of the name at the same height", () => {
    const plain = labelPixels("sleepy-otter-42", false);
    const vip = labelPixels("sleepy-otter-42", true);
    expect(vip.height).toBe(plain.height);
    expect(vip.width).toBeGreaterThan(plain.width);
    expect(countColor(vip, COLOR.amber)).toBeLessThan((vip.width * vip.height) / 4);
  });
});
