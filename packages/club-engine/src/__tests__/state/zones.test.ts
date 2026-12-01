import { AGENT_STATES } from "@afteroffice/core";
import { describe, expect, it } from "vitest";
import { MAIN_LAYOUT } from "../../layouts/catalog";
import { createRng } from "../../mathematics/rng";
import { isWalkable } from "../../state/layout";
import { canWander, pickTile, zoneForState } from "../../state/zones";

describe("zones", () => {
  it("maps every state to a zone", () => {
    expect(AGENT_STATES.map((state) => zoneForState(state, false))).toEqual([
      "dance",
      "dj",
      "bar",
      "sofa",
      "door",
      "spill",
    ]);
  });

  it("keeps VIP agents in the VIP zone", () => {
    for (const state of AGENT_STATES) {
      expect(zoneForState(state, true)).toBe("vip");
    }
  });

  it("has walkable tiles and VIP capacity of 12", () => {
    for (const tiles of Object.values(MAIN_LAYOUT.zoneTiles)) {
      expect(tiles.length).toBeGreaterThan(0);
      expect(tiles.every((tile) => isWalkable(MAIN_LAYOUT, tile))).toBe(true);
    }
    expect(MAIN_LAYOUT.zoneTiles.vip).toHaveLength(12);
  });

  it("picks free tiles and falls back to the dance floor when a zone is full", () => {
    const rng = createRng(7);
    const taken = new Set(MAIN_LAYOUT.zoneTiles.dj.map((tile) => `${tile.x},${tile.y}`));
    const tile = pickTile(MAIN_LAYOUT, "dj", taken, rng);
    expect(tile).not.toBeNull();
    expect(taken.has(`${tile?.x},${tile?.y}`)).toBe(false);
    const everything = new Set(
      [...MAIN_LAYOUT.zoneTiles.dj, ...MAIN_LAYOUT.zoneTiles.dance].map((t) => `${t.x},${t.y}`),
    );
    expect(pickTile(MAIN_LAYOUT, "dj", everything, rng)).toBeNull();
    expect(canWander(MAIN_LAYOUT, "dance")).toBe(true);
    expect(canWander(MAIN_LAYOUT, "dj")).toBe(false);
  });
});
