import { type Tile, tileKey } from "../mathematics/iso";
import { GRID_SIZE, type Rect, rectTiles } from "./geometry";
import type { ClubLayout, LayoutSpec, ZoneId } from "./types";

function inBounds(tile: Tile): boolean {
  return tile.x >= 0 && tile.y >= 0 && tile.x < GRID_SIZE && tile.y < GRID_SIZE;
}

export function compileLayout(spec: LayoutSpec): ClubLayout {
  const zoneRects: Record<ZoneId, readonly Rect[]> = {
    dance: [spec.dance],
    dj: spec.zones.dj,
    bar: spec.zones.bar,
    sofa: spec.zones.sofa,
    door: spec.zones.door,
    spill: spec.zones.spill,
    vip: [spec.vip],
  };
  const blocked = new Set(spec.pieces.flatMap((piece) => rectTiles(piece)).map(tileKey));
  for (const booth of spec.pieces.filter((piece) => piece.kind === "booth")) {
    for (const tile of rectTiles({ x: 0, y: 0, w: booth.x + booth.w + 1, h: booth.y })) {
      blocked.add(tileKey(tile));
    }
  }
  const open = (zone: ZoneId): Tile[] =>
    zoneRects[zone]
      .flatMap((rect) => rectTiles(rect))
      .filter((tile) => inBounds(tile) && !blocked.has(tileKey(tile)));
  const zoneTiles: Record<ZoneId, readonly Tile[]> = {
    dance: open("dance"),
    dj: open("dj"),
    bar: open("bar"),
    sofa: open("sofa"),
    door: open("door"),
    spill: open("spill"),
    vip: open("vip"),
  };
  return {
    ...spec,
    zoneRects,
    zoneTiles,
    blocked,
    barGlow: zoneTiles.bar.flatMap((tile) => [tile, { x: tile.x + 1, y: tile.y }]).filter(inBounds),
  };
}
