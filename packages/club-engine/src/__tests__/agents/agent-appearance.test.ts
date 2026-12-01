import { describe, expect, it } from "vitest";
import { appearanceAt, appearanceFor, swapPeriodMs } from "../../agents/agent-appearance";
import { ACCESSORIES } from "../../sprites/agent-types";

const IDS = Array.from({ length: 200 }, (_, index) => `agent${index.toString(36)}xyz`);

function differingFields(
  a: ReturnType<typeof appearanceFor>,
  b: ReturnType<typeof appearanceFor>,
): number {
  return (Object.keys(a) as (keyof typeof a)[]).filter((key) => a[key] !== b[key]).length;
}

describe("agent appearance", () => {
  it("maps the same id to the same appearance", () => {
    expect(appearanceFor("sleepy-otter-42")).toEqual(appearanceFor("sleepy-otter-42"));
  });

  it("usually gives different ids different looks", () => {
    const looks = new Set(IDS.map((id) => JSON.stringify(appearanceFor(id))));
    expect(looks.size).toBeGreaterThan(IDS.length / 2);
  });

  it("changes at most one field per time bucket and never the body, head or antenna", () => {
    for (const id of IDS.slice(0, 40)) {
      const base = appearanceFor(id);
      const period = swapPeriodMs(id);
      expect(period).toBeGreaterThanOrEqual(30_000);
      expect(period).toBeLessThanOrEqual(90_000);
      for (let bucket = 0; bucket < 30; bucket += 1) {
        const look = appearanceAt(id, bucket * period + 1, false);
        expect(look.body).toBe(base.body);
        expect(look.head).toBe(base.head);
        expect(look.antenna).toBe(base.antenna);
        expect(differingFields(look, base)).toBeLessThanOrEqual(1);
        expect(ACCESSORIES).toContain(look.accessory);
      }
    }
  });

  it("swaps at most one accessory between consecutive buckets", () => {
    for (const id of IDS.slice(0, 40)) {
      const period = swapPeriodMs(id);
      for (let bucket = 0; bucket < 30; bucket += 1) {
        const before = appearanceAt(id, bucket * period, false);
        const after = appearanceAt(id, (bucket + 1) * period, false);
        const accessoryChanged = before.accessory !== after.accessory ? 1 : 0;
        expect(accessoryChanged).toBeLessThanOrEqual(1);
      }
    }
  });

  it("keeps the base look under reduced motion", () => {
    for (const id of IDS.slice(0, 20)) {
      for (let t = 0; t < 600_000; t += 7_919) {
        expect(appearanceAt(id, t, true)).toEqual(appearanceFor(id));
      }
    }
  });
});
