import { type Container, Sprite, type Texture } from "pixi.js";
import { GRID_SIZE } from "../layouts/geometry";
import type { ClubLayout, VipSide } from "../layouts/types";
import { tileToScreen } from "../mathematics/iso";
import { cachedTexture } from "../sprites/textures";
import { postPixels, ropePixels, vipSignPixels } from "./props";

function place(texture: Texture, x: number, y: number, z: number, ax = 0, ay = 0): Sprite {
  const result = new Sprite(texture);
  result.anchor.set(ax, ay);
  result.position.set(Math.round(x), Math.round(y));
  result.zIndex = z;
  return result;
}

function ropedSides(layout: ClubLayout): VipSide[] {
  const { x, y, w, h } = layout.vip;
  const sides: VipSide[] = [];
  if (x > 1) sides.push("left");
  if (x + w < GRID_SIZE - 1) sides.push("right");
  if (y > 1) sides.push("back");
  if (y + h < GRID_SIZE - 1) sides.push("front");
  return sides;
}

function buildVipRopes(layout: ClubLayout, things: Container): void {
  const { x, y, w, h } = layout.vip;
  const gate = layout.vipGate;
  const post = cachedTexture("post", postPixels);
  const ropeRight = cachedTexture("rope-dr", () => ropePixels("down-right"));
  const ropeLeft = cachedTexture("rope-dl", () => ropePixels("down-left"));
  const posts = new Map<string, { x: number; y: number }>();
  for (const side of ropedSides(layout)) {
    const alongY = side === "left" || side === "right";
    const edge = side === "left" ? x : side === "right" ? x + w : side === "back" ? y : y + h;
    const length = alongY ? h : w;
    const start = alongY ? y : x;
    for (let step = 0; step <= length; step += 1) {
      const vertex = alongY ? { x: edge, y: start + step } : { x: start + step, y: edge };
      posts.set(`${vertex.x},${vertex.y}`, vertex);
    }
    for (let step = 0; step < length; step += 1) {
      const at = start + step;
      if (gate.side === side && gate.at === at) {
        continue;
      }
      if (alongY) {
        const p = tileToScreen(edge, at + 1);
        things.addChild(place(ropeLeft, p.x, p.y - 18 - 20, (edge + at + 1) * 20 - 1));
      } else {
        const p = tileToScreen(at, edge);
        things.addChild(place(ropeRight, p.x, p.y - 18, (at + edge + 1) * 20 - 1));
      }
    }
  }
  for (const vertex of posts.values()) {
    const p = tileToScreen(vertex.x, vertex.y);
    const piece = place(post, p.x, p.y, (vertex.x + vertex.y) * 20, 0.5, 1);
    piece.scale.set(2);
    things.addChild(piece);
  }
}

function buildVipSign(layout: ClubLayout, things: Container): void {
  const { x, y, w, h } = layout.vip;
  const sign = cachedTexture("vip-sign", vipSignPixels);
  const frontRoped = ropedSides(layout).includes("front");
  const cornerY = frontRoped ? y + h : y;
  const corner = tileToScreen(x + w, cornerY);
  const board = place(sign, corner.x, corner.y - 20, (x + w + cornerY) * 20 + 2, 0.5, 1);
  board.scale.set(3);
  things.addChild(board);
}

export function buildVipArea(layout: ClubLayout, things: Container): void {
  buildVipRopes(layout, things);
  buildVipSign(layout, things);
}
