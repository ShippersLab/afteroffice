import { AGENT_STATES, floorRoomId, type PublicAgent } from "@afteroffice/core";
import { describe, expect, it } from "vitest";
import { LAYOUT_LIST, LAYOUTS, layoutForFloor, layoutForRoom } from "../../layouts/catalog";
import { FLOOR_NAMES, floorName, LAYOUT_IDS, layoutIdForFloor } from "../../layouts/floor-names";
import { EQUALIZER_U, GRID_SIZE, type Rect, rectsOverlap, rectTiles } from "../../layouts/geometry";
import type { ClubLayout } from "../../layouts/types";
import { ZONE_IDS } from "../../layouts/types";
import { tileKey } from "../../mathematics/iso";
import { findPath } from "../../mathematics/pathing";
import { PLACEMENTS } from "../../scene/placements";
import { applyMessage, createModel, tickModel } from "../../state/club-model";
import { isWalkable } from "../../state/layout";
import { rulesFor } from "../../state/path-rules";

const MIN_BAR_VIP_TILES = 8;
const TILE_PX = 40;
const EQ_HALF = (26 * 3) / 2 / TILE_PX;
const DOOR_HALF = (22 * 3) / 2 / TILE_PX;
const SOLO_KINDS = new Set(["speaker", "arcade", "jukebox"]);

type Span = { readonly name: string; readonly from: number; readonly to: number };

function wallSpans(layout: ClubLayout, side: "left" | "right"): Span[] {
  const spans: Span[] = layout.decals
    .filter((decal) => decal.side === side)
    .map((decal) => {
      const spec = PLACEMENTS[decal.id];
      const half = (spec.gridW * spec.scale) / 2 / TILE_PX;
      return { name: String(decal.id), from: decal.u - half, to: decal.u + half };
    });
  if (side === "left") {
    const door = layout.door.y + 0.7;
    spans.push({ name: "door", from: door - DOOR_HALF, to: door + DOOR_HALF });
    if (layout.wall === "speakers") {
      const u = layout.equalizerU ?? EQUALIZER_U;
      spans.push({ name: "equalizer", from: u - EQ_HALF, to: u + EQ_HALF });
    }
  }
  return spans;
}

function touches(a: Rect, b: Rect): boolean {
  return rectsOverlap({ x: a.x - 1, y: a.y - 1, w: a.w + 2, h: a.h + 2 }, b);
}

function reach(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
}

function agent(index: number, state: PublicAgent["state"], vip: boolean): PublicAgent {
  return {
    id: `agent${String(index).padStart(7, "0")}`,
    handle: "sleepy-otter-42",
    agent: "claude-code",
    state,
    vip,
  };
}

describe("floor to layout selection", () => {
  it("cycles through the layouts for higher floors", () => {
    const ids = [1, 2, 3, 4, 5, 6, 7].map(layoutIdForFloor);
    expect(ids).toEqual(["main", "lounge", "rooftop", "main", "lounge", "rooftop", "main"]);
    expect(layoutForFloor(10).id).toBe("main");
    expect(layoutForRoom(floorRoomId(8)).id).toBe("lounge");
  });

  it("falls back to the first layout for invalid floors", () => {
    expect(layoutIdForFloor(0)).toBe("main");
    expect(layoutIdForFloor(-4)).toBe("main");
  });

  it("names every layout", () => {
    expect(LAYOUT_IDS).toHaveLength(3);
    expect(floorName(1).short).toBe("Main");
    expect(floorName(2).short).toBe("Lounge");
    expect(floorName(3).short).toBe("Rooftop");
    expect(floorName(5)).toEqual(FLOOR_NAMES.lounge);
  });
});

describe.each(LAYOUT_LIST)("layout $id", (layout) => {
  it("keeps every zone tile inside the grid and off furniture", () => {
    for (const zone of ZONE_IDS) {
      const raw = layout.zoneRects[zone].flatMap((rect) => rectTiles(rect));
      expect(raw.length).toBeGreaterThan(0);
      expect(layout.zoneTiles[zone]).toHaveLength(raw.length);
      for (const tile of layout.zoneTiles[zone]) {
        expect(isWalkable(layout, tile)).toBe(true);
      }
    }
  });

  it("reaches the dance floor, DJ booth, bar, sofas, door and spill zone from the door", () => {
    for (const zone of ["dance", "dj", "bar", "sofa", "door", "spill"] as const) {
      for (const tile of layout.zoneTiles[zone]) {
        expect(findPath(layout.door, tile, rulesFor(layout, false))).not.toBeNull();
      }
    }
  });

  it("lets VIPs reach the VIP area and keeps everyone else out", () => {
    for (const tile of layout.zoneTiles.vip) {
      expect(findPath(layout.door, tile, rulesFor(layout, true))).not.toBeNull();
      expect(findPath(layout.door, tile, rulesFor(layout, false))).toBeNull();
    }
  });

  it("keeps the bar and the VIP area far apart", () => {
    let nearest = Number.POSITIVE_INFINITY;
    for (const bar of layout.zoneTiles.bar) {
      for (const vip of layout.zoneTiles.vip) {
        nearest = Math.min(nearest, reach(bar, vip));
      }
    }
    expect(nearest).toBeGreaterThanOrEqual(MIN_BAR_VIP_TILES);
  });

  it("keeps furniture off every walking lane and off other furniture", () => {
    for (const lane of layout.lanes) {
      for (const piece of layout.pieces) {
        expect(rectsOverlap(piece, lane)).toBe(false);
      }
    }
    layout.pieces.forEach((piece, index) => {
      expect(piece.x).toBeGreaterThanOrEqual(0);
      expect(piece.y).toBeGreaterThanOrEqual(0);
      expect(piece.x + piece.w).toBeLessThanOrEqual(GRID_SIZE);
      expect(piece.y + piece.h).toBeLessThanOrEqual(GRID_SIZE);
      for (const other of layout.pieces.slice(index + 1)) {
        expect(rectsOverlap(piece, other)).toBe(false);
      }
    });
  });

  it("never glues two speakers, arcades or jukeboxes together", () => {
    const solos = layout.pieces.filter((piece) => SOLO_KINDS.has(piece.kind));
    solos.forEach((piece, index) => {
      for (const other of solos.slice(index + 1)) {
        expect(touches(piece, other)).toBe(false);
      }
    });
  });

  it("keeps wall decor, the equalizer and the door from overlapping on a wall", () => {
    for (const side of ["left", "right"] as const) {
      const spans = wallSpans(layout, side).toSorted((a, b) => a.from - b.from);
      spans.forEach((span, index) => {
        expect(span.from).toBeGreaterThanOrEqual(0);
        expect(span.to).toBeLessThanOrEqual(GRID_SIZE);
        const next = spans[index + 1] ?? { from: GRID_SIZE };
        expect(span.to).toBeLessThanOrEqual(next.from);
      });
    }
  });

  it("keeps the door on the left wall and off furniture", () => {
    expect(layout.door.x).toBe(0);
    for (const piece of layout.pieces) {
      expect(rectsOverlap(piece, { ...layout.door, w: 1, h: 1 })).toBe(false);
    }
  });

  it("keeps the core furniture and the same sponsor placements", () => {
    const kinds = new Set(layout.pieces.map((piece) => piece.kind));
    for (const kind of ["booth", "bar", "vip-sofa", "speaker"] as const) {
      expect(kinds.has(kind)).toBe(true);
    }
    const ids = layout.decals.map((decal) => decal.id).toSorted();
    expect(ids).toEqual(["billboard", "neon", "poster", "sponsor-slot"]);
  });

  it("puts the DJ in front of the booth and keeps every path off its far side", () => {
    const booths = layout.pieces.filter((piece) => piece.kind === "booth");
    expect(booths.length).toBeGreaterThan(0);
    const furniture = new Set(layout.pieces.flatMap((piece) => rectTiles(piece)).map(tileKey));
    for (const stand of layout.zoneTiles.dj) {
      expect(isWalkable(layout, stand)).toBe(true);
      expect(furniture.has(tileKey(stand))).toBe(false);
      for (const booth of booths) {
        expect(stand.y).toBeGreaterThan(booth.y);
      }
    }
    for (const booth of booths) {
      for (let y = 0; y < booth.y; y += 1) {
        for (let x = 0; x <= booth.x + booth.w; x += 1) {
          expect(isWalkable(layout, { x, y })).toBe(false);
        }
      }
    }
  });

  it("keeps agents on walkable tiles for every state", () => {
    const model = createModel(layout);
    const agents = AGENT_STATES.flatMap((state, index) => [
      agent(index * 2, state, false),
      agent(index * 2 + 1, state, true),
    ]);
    applyMessage(model, { type: "snapshot", roomId: "floor-1", online: agents.length, agents });
    for (let step = 0; step < 400; step += 1) {
      tickModel(model, 250);
      for (const placed of model.agents.values()) {
        expect(isWalkable(layout, placed.tile)).toBe(true);
      }
    }
  });
});

describe("layout catalog", () => {
  it("moves the big structures and sponsors between floors", () => {
    const [main, lounge, rooftop] = [LAYOUTS.main, LAYOUTS.lounge, LAYOUTS.rooftop];
    for (const [a, b] of [
      [main, lounge],
      [lounge, rooftop],
      [main, rooftop],
    ] as const) {
      expect(a.vip).not.toEqual(b.vip);
      expect(a.dance).not.toEqual(b.dance);
      expect(a.door).not.toEqual(b.door);
      expect(a.zones.bar).not.toEqual(b.zones.bar);
      expect(a.zones.dj).not.toEqual(b.zones.dj);
      expect(a.decals).not.toEqual(b.decals);
    }
  });

  it("differs between floors", () => {
    expect(LAYOUTS.main.pieces).not.toEqual(LAYOUTS.lounge.pieces);
    expect(LAYOUTS.lounge.pieces).not.toEqual(LAYOUTS.rooftop.pieces);
    expect(LAYOUTS.rooftop.wall).toBe("skyline");
  });
});
