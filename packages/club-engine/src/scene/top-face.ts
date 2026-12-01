import { TILE_H, TILE_W } from "../mathematics/iso";
import type { Pixels } from "../sprites/pixels";

export function topPoint(d: number, u: number, v: number): { x: number; y: number } {
  return {
    x: Math.round((d + u - v) * (TILE_W / 2)),
    y: Math.round((u + v) * (TILE_H / 2)),
  };
}

export function paintTop(
  box: Pixels,
  w: number,
  d: number,
  topColor: number,
  paint: (u: number, v: number) => number | null,
): void {
  const hw = TILE_W / 2;
  const hh = TILE_H / 2;
  for (let py = 0; py < (w + d) * hh; py += 1) {
    for (let px = 0; px < (w + d) * hw; px += 1) {
      if (box.getColor(px, py) !== topColor) {
        continue;
      }
      const cx = px + 0.5;
      const cy = py + 0.5;
      const u = (cy / hh + (cx - d * hw) / hw) / 2;
      const v = (cy / hh - (cx - d * hw) / hw) / 2;
      const color = paint(u, v);
      if (color !== null) {
        box.set(px, py, color);
      }
    }
  }
}
