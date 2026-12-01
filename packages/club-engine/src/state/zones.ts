import type { AgentState } from "@afteroffice/core";
import type { ClubLayout, ZoneId } from "../layouts/types";
import { type Tile, tileKey } from "../mathematics/iso";
import type { Rng } from "../mathematics/rng";

export type { ZoneId };

export const WANDER_MIN_TILES = 6;

export function zoneForState(state: AgentState, vip: boolean): ZoneId {
  if (vip) {
    return "vip";
  }
  switch (state) {
    case "dancing":
      return "dance";
    case "dj-booth":
      return "dj";
    case "at-the-bar":
      return "bar";
    case "asleep-on-the-sofa":
      return "sofa";
    case "stuck-at-the-door":
      return "door";
    case "spilled-drink":
      return "spill";
    default: {
      const unhandled: never = state;
      throw new Error(`Unhandled agent state: ${String(unhandled)}`);
    }
  }
}

function freeIn(tiles: readonly Tile[], taken: ReadonlySet<string>): Tile[] {
  return tiles.filter((tile) => !taken.has(tileKey(tile)));
}

export function pickTile(
  layout: ClubLayout,
  zone: ZoneId,
  taken: ReadonlySet<string>,
  rng: Rng,
): Tile {
  const own = layout.zoneTiles[zone];
  const free = freeIn(own, taken);
  const fallback = zone === "vip" ? [] : freeIn(layout.zoneTiles.dance, taken);
  const pool = free.length > 0 ? free : fallback.length > 0 ? fallback : own;
  return rng.pick(pool) ?? { x: 0, y: 12 };
}

export function canWander(layout: ClubLayout, zone: ZoneId): boolean {
  return layout.zoneTiles[zone].length >= WANDER_MIN_TILES;
}
