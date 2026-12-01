import { describe, expect, it } from "vitest";
import { MAIN_LAYOUT } from "../../layouts/catalog";
import { findPath } from "../../mathematics/pathing";
import { isWalkable } from "../../state/layout";
import { rulesFor } from "../../state/path-rules";

describe("findPath", () => {
  it("returns an empty path when already there", () => {
    expect(findPath({ x: 3, y: 3 }, { x: 3, y: 3 }, rulesFor(MAIN_LAYOUT, false))).toEqual([]);
  });

  it("walks tile by tile and avoids furniture", () => {
    const path = findPath(MAIN_LAYOUT.door, { x: 3, y: 2 }, rulesFor(MAIN_LAYOUT, false));
    expect(path).not.toBeNull();
    let prev = MAIN_LAYOUT.door;
    for (const step of path ?? []) {
      expect(Math.abs(step.x - prev.x) + Math.abs(step.y - prev.y)).toBe(1);
      expect(isWalkable(MAIN_LAYOUT, step)).toBe(true);
      prev = step;
    }
    expect(prev).toEqual({ x: 3, y: 2 });
  });

  it("refuses blocked targets", () => {
    expect(findPath(MAIN_LAYOUT.door, { x: 6, y: 1 }, rulesFor(MAIN_LAYOUT, false))).toBeNull();
  });

  it("keeps regular agents out of the VIP corner but lets VIPs in", () => {
    expect(findPath(MAIN_LAYOUT.door, { x: 15, y: 3 }, rulesFor(MAIN_LAYOUT, false))).toBeNull();
    expect(findPath(MAIN_LAYOUT.door, { x: 15, y: 3 }, rulesFor(MAIN_LAYOUT, true))).not.toBeNull();
  });
});
