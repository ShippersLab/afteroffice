import { GRID_SIZE, rectHas } from "../layouts/geometry";
import type { ClubLayout } from "../layouts/types";
import { type Tile, tileKey } from "../mathematics/iso";

export function inBounds(tile: Tile): boolean {
  return tile.x >= 0 && tile.y >= 0 && tile.x < GRID_SIZE && tile.y < GRID_SIZE;
}

export function isWalkable(layout: ClubLayout, tile: Tile): boolean {
  return inBounds(tile) && !layout.blocked.has(tileKey(tile));
}

export function isVipTile(layout: ClubLayout, tile: Tile): boolean {
  return rectHas(layout.vip, tile);
}

export function isDanceTile(layout: ClubLayout, tile: Tile): boolean {
  return rectHas(layout.dance, tile);
}
