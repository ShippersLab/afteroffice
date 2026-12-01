import { COLOR } from "../sprites/palette";
import { Pixels } from "../sprites/pixels";
import { discPixels } from "./floor-art";
import type { BoxColors } from "./iso-box";
import { paintTop, topPoint } from "./top-face";

export const TUB_COLORS: BoxColors = {
  top: COLOR.lilac,
  left: COLOR.muted,
  right: 0x6b5fb0,
  line: COLOR.ink,
};

export const FIRE_COLORS: BoxColors = {
  top: 0x4a3d7a,
  left: COLOR.line,
  right: COLOR.panel,
  line: COLOR.ink,
};

export const LOUNGER_COLORS: BoxColors = {
  top: COLOR.lilac,
  left: COLOR.muted,
  right: 0x6b5fb0,
  line: COLOR.ink,
};

export const JUKEBOX_COLORS: BoxColors = {
  top: COLOR.magenta,
  left: 0xb02a74,
  right: 0x8c1f5c,
  line: COLOR.ink,
};

const FLAME: readonly string[] = [
  "....a....",
  "...aca...",
  "...acca..",
  "..accca..",
  ".aacyyca.",
  ".acyyyca.",
  "aacyyyyca",
  "acyyiyyca",
  "acyyiyyca",
  ".accyycc.",
];

export function decorateTub(box: Pixels, w: number, d: number): void {
  paintTop(box, w, d, TUB_COLORS.top, (u, v) => {
    const edge = Math.min(u, v, w - u, d - v);
    if (edge < 0.18) {
      return null;
    }
    if (edge < 0.26) {
      return COLOR.ink;
    }
    const ripple = Math.floor(u * 9) % 4 === 0 && Math.floor(v * 7) % 3 === 0;
    return ripple ? COLOR.ivory : COLOR.cyan;
  });
  for (const [u, v] of [
    [1.0, 1.1],
    [1.9, 1.7],
    [1.5, 0.7],
  ] as const) {
    const p = topPoint(d, u, v);
    box.fillRect(p.x, p.y, 2, 1, COLOR.strobe);
  }
}

export function decorateFirePit(box: Pixels, w: number, d: number): void {
  paintTop(box, w, d, FIRE_COLORS.top, (u, v) => {
    const edge = Math.min(u, v, w - u, d - v);
    if (edge < 0.2) {
      return (Math.floor(u * 5) + Math.floor(v * 5)) % 2 === 0 ? COLOR.muted : null;
    }
    return COLOR.ink;
  });
  const center = topPoint(d, w / 2, d / 2);
  const flame = Pixels.fromGrid(FLAME, {
    a: COLOR.coral,
    c: COLOR.amber,
    y: COLOR.strobe,
    i: COLOR.ivory,
  });
  box.fillRect(center.x - 8, center.y + 1, 16, 3, 0x5e3410);
  box.fillRect(center.x - 6, center.y, 12, 2, 0x9a5a1c);
  box.blit(flame, center.x - 9, center.y - 18, { scale: 2 });
}

export function decorateLounger(box: Pixels, w: number, d: number): void {
  paintTop(box, w, d, LOUNGER_COLORS.top, (u, v) => {
    if (v < 0.5) {
      return COLOR.cyan;
    }
    return v > d / 2 && v < d / 2 + 0.2 ? COLOR.magenta : null;
  });
}

export function decorateJukebox(box: Pixels): void {
  box.blit(discPixels(14, 10, COLOR.ink), 6, 30, { scale: 2, shear: 0.5 });
  box.blit(discPixels(10, 6, COLOR.amber), 10, 33, { scale: 2, shear: 0.5 });
  box.fillRect(8, 64, 3, 3, COLOR.cyan);
  box.fillRect(16, 68, 3, 3, COLOR.ivory);
  box.fillRect(24, 72, 3, 3, COLOR.laser);
}
