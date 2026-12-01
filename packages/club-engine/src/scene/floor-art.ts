import { GRID_SIZE } from "../layouts/geometry";
import type { WallColors } from "../layouts/types";
import { TILE_H, TILE_W } from "../mathematics/iso";
import { hashString } from "../mathematics/rng";
import { COLOR } from "../sprites/palette";
import { Pixels } from "../sprites/pixels";

export const WALL_H = 170;
export const WALL_SPAN = (GRID_SIZE * TILE_W) / 2;

function insideDiamond(x: number, y: number, inset: number): boolean {
  const dx = Math.abs(x + 0.5 - TILE_W / 2) / (TILE_W / 2);
  const dy = Math.abs(y + 0.5 - TILE_H / 2) / (TILE_H / 2);
  return dx + dy <= 1 - inset / (TILE_H / 2);
}

export function floorTile(fill: number, edge: number): Pixels {
  const pixels = new Pixels(TILE_W, TILE_H);
  for (let y = 0; y < TILE_H; y += 1) {
    for (let x = 0; x < TILE_W; x += 1) {
      if (insideDiamond(x, y, 0)) {
        pixels.set(x, y, insideDiamond(x, y, 1) ? fill : edge);
      }
    }
  }
  return pixels;
}

export function glowTile(color: number): Pixels {
  const pixels = new Pixels(TILE_W, TILE_H);
  for (let y = 0; y < TILE_H; y += 1) {
    for (let x = 0; x < TILE_W; x += 1) {
      if (insideDiamond(x, y, 4)) {
        pixels.set(x, y, color);
      }
    }
  }
  return pixels;
}

export function discPixels(width: number, height: number, color: number): Pixels {
  const pixels = new Pixels(width, height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const dx = (x + 0.5 - width / 2) / (width / 2);
      const dy = (y + 0.5 - height / 2) / (height / 2);
      if (dx * dx + dy * dy <= 1) {
        pixels.set(x, y, color);
      }
    }
  }
  return pixels;
}

export function wallStrip(side: "right" | "left", colors: WallColors): Pixels {
  const pixels = new Pixels(WALL_SPAN, WALL_SPAN / 2 + WALL_H);
  for (let px = 0; px < WALL_SPAN; px += 1) {
    const slope = side === "right" ? px : WALL_SPAN - 1 - px;
    const top = Math.floor(slope / 2);
    for (let i = 0; i < WALL_H; i += 1) {
      const fromBottom = WALL_H - 1 - i;
      let color = colors.base;
      if (i < 4) {
        color = COLOR.haze;
      } else if (fromBottom < 4) {
        color = COLOR.line;
      } else if (fromBottom < 40) {
        color = px % 40 === 0 ? COLOR.panel : colors.alt;
      } else if (px % 40 === 0) {
        color = COLOR.line;
      }
      pixels.set(px, top + i, color);
    }
  }
  return pixels;
}

const SKY_BAND = 24;
const PARAPET_H = 22;
const BUILDING_MIN = 14;
const WINDOW_COLORS = [COLOR.amber, COLOR.cyan, COLOR.lilac, COLOR.amber] as const;

function skylineHeight(index: number): number {
  return 38 + (hashString(`skyline-${index}`) % 70);
}

function skylineColumn(px: number, fromBottom: number, colors: WallColors): number {
  const index = Math.floor(px / BUILDING_MIN);
  const heightHere = skylineHeight(index);
  const above = fromBottom - PARAPET_H;
  if (above < heightHere) {
    const edge = px % BUILDING_MIN === 0 || above === heightHere - 1;
    if (edge) {
      return COLOR.ink;
    }
    const lit = px % 4 === 2 && above % 6 === 3 && hashString(`win-${px}-${above}`) % 3 !== 0;
    return lit
      ? (WINDOW_COLORS[hashString(`wc-${px}-${above}`) % WINDOW_COLORS.length] ?? COLOR.amber)
      : colors.alt;
  }
  const band = Math.min(2, Math.floor(above / SKY_BAND));
  const star = hashString(`star-${px}-${fromBottom}`) % 331 === 0;
  return star ? COLOR.ivory : band === 0 ? colors.alt : colors.base;
}

export function skylineStrip(side: "right" | "left", colors: WallColors): Pixels {
  const pixels = new Pixels(WALL_SPAN, WALL_SPAN / 2 + WALL_H);
  for (let px = 0; px < WALL_SPAN; px += 1) {
    const slope = side === "right" ? px : WALL_SPAN - 1 - px;
    const top = Math.floor(slope / 2);
    for (let i = 0; i < WALL_H; i += 1) {
      const fromBottom = WALL_H - 1 - i;
      let color: number;
      if (i < 3) {
        color = COLOR.line;
      } else if (fromBottom < 3) {
        color = COLOR.line;
      } else if (fromBottom < PARAPET_H) {
        color =
          fromBottom === PARAPET_H - 1 ? COLOR.muted : px % 40 === 0 ? COLOR.line : COLOR.panel;
      } else {
        color = skylineColumn(slope, fromBottom, colors);
      }
      pixels.set(px, top + i, color);
    }
  }
  return pixels;
}
