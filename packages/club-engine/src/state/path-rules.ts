import type { ClubLayout } from "../layouts/types";
import type { Tile } from "../mathematics/iso";
import type { PathRules } from "../mathematics/pathing";
import { isVipTile, isWalkable } from "./layout";

function throughGate(layout: ClubLayout, from: Tile, to: Tile): boolean {
  const { x, y, w, h } = layout.vip;
  const { side, at } = layout.vipGate;
  const inner = isVipTile(layout, from) ? from : to;
  const outer = inner === from ? to : from;
  switch (side) {
    case "left":
      return inner.x === x && inner.y === at && outer.y === at;
    case "right":
      return inner.x === x + w - 1 && inner.y === at && outer.y === at;
    case "back":
      return inner.y === y && inner.x === at && outer.x === at;
    case "front":
      return inner.y === y + h - 1 && inner.x === at && outer.x === at;
  }
}

export function rulesFor(layout: ClubLayout, vip: boolean): PathRules {
  return {
    walkable: (tile) => isWalkable(layout, tile),
    canStep: (from, to) => {
      if (isVipTile(layout, from) === isVipTile(layout, to)) {
        return true;
      }
      return vip && throughGate(layout, from, to);
    },
  };
}
