import type { FloorSummary } from "@afteroffice/core";
import { describe, expect, it } from "vitest";
import { pickWanderTarget, shouldWander, WANDER_ODDS } from "../../session/wander";

const floor = (roomId: string, online: number, capacity = 80): FloorSummary => ({
  roomId,
  online,
  capacity,
});

describe("shouldWander", () => {
  it("wanders in 1 of 4 rolls", () => {
    expect(WANDER_ODDS).toBe(4);
    expect(shouldWander(() => 0)).toBe(true);
    expect(shouldWander(() => 0.24)).toBe(true);
    expect(shouldWander(() => 0.25)).toBe(false);
    expect(shouldWander(() => 0.99)).toBe(false);
  });
});

describe("pickWanderTarget", () => {
  const floors = [floor("floor-1", 10), floor("floor-2", 10), floor("floor-3", 10)];

  it("excludes the current floor", () => {
    expect(pickWanderTarget(floors, "floor-1", () => 0)).toBe("floor-2");
    expect(pickWanderTarget(floors, "floor-1", () => 0.99)).toBe("floor-3");
  });

  it("skips full floors", () => {
    const withFull = [floor("floor-1", 10), floor("floor-2", 80), floor("floor-3", 10)];
    expect(pickWanderTarget(withFull, "floor-1", () => 0)).toBe("floor-3");
  });

  it("returns undefined when no other floor has space", () => {
    const full = [floor("floor-1", 10), floor("floor-2", 80)];
    expect(pickWanderTarget(full, "floor-1", () => 0)).toBeUndefined();
    expect(pickWanderTarget([floor("floor-1", 1)], "floor-1", () => 0)).toBeUndefined();
  });

  it("uses the injected random source", () => {
    const picks = [0, 0.5, 0.99].map((roll) => pickWanderTarget(floors, "floor-9", () => roll));
    expect(picks).toEqual(["floor-1", "floor-2", "floor-3"]);
  });
});
