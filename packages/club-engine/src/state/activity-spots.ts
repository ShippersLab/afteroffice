import { type Rect, rectTiles } from "../layouts/geometry";
import type { ClubLayout, PieceKind } from "../layouts/types";
import { type Tile, tileKey } from "../mathematics/iso";
import { isVipTile, isWalkable } from "./layout";

export type ActivitySpots = {
  readonly pool: readonly Tile[];
  readonly vipSeats: readonly Tile[];
};

const cache = new WeakMap<ClubLayout, ActivitySpots>();

function neighbors(tile: Tile): Tile[] {
  return [
    { x: tile.x + 1, y: tile.y },
    { x: tile.x - 1, y: tile.y },
    { x: tile.x, y: tile.y + 1 },
    { x: tile.x, y: tile.y - 1 },
  ];
}

function sidesOf(rects: readonly Rect[]): Tile[] {
  const inside = new Set(rects.flatMap(rectTiles).map(tileKey));
  const seen = new Set<string>();
  const sides: Tile[] = [];
  for (const tile of rects.flatMap(rectTiles)) {
    for (const side of neighbors(tile)) {
      const key = tileKey(side);
      if (!inside.has(key) && !seen.has(key)) {
        seen.add(key);
        sides.push(side);
      }
    }
  }
  return sides;
}

function piecesOf(layout: ClubLayout, kind: PieceKind): Rect[] {
  return layout.pieces.filter((piece) => piece.kind === kind);
}

function computeSpots(layout: ClubLayout): ActivitySpots {
  const pool = sidesOf(piecesOf(layout, "pool-table")).filter(
    (tile) => isWalkable(layout, tile) && !isVipTile(layout, tile),
  );
  const vipSeats = sidesOf(piecesOf(layout, "vip-sofa")).filter(
    (tile) => isWalkable(layout, tile) && isVipTile(layout, tile),
  );
  return { pool, vipSeats };
}

export function activitySpots(layout: ClubLayout): ActivitySpots {
  const cached = cache.get(layout);
  if (cached) {
    return cached;
  }
  const spots = computeSpots(layout);
  cache.set(layout, spots);
  return spots;
}
