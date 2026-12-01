import { COLOR } from "../sprites/palette";
import type { Pixels } from "../sprites/pixels";
import type { BoxColors } from "./iso-box";
import { paintTop, topPoint } from "./top-face";

export const POOL_COLORS: BoxColors = {
  top: 0x9a5a1c,
  left: 0x6b3b10,
  right: 0x4a280a,
  line: COLOR.ink,
};

const FELT = 0x2f9d52;
const FELT_LIGHT = 0x3fb862;
const CUSHION = 0x1f6b38;
const RAIL_SIGHT = 0xe5c48f;
const CUE_SHAFT = 0xe0a64a;
const CUE_TIP = COLOR.ivory;
const CUE_BUTT = 0x5e3410;
const RAIL = 0.2;
const CUSHION_EDGE = 0.3;

const POCKETS: readonly (readonly [number, number])[] = [
  [0.17, 0.17],
  [1.5, 0.12],
  [2.83, 0.17],
  [0.17, 1.83],
  [1.5, 1.88],
  [2.83, 1.83],
];

const RACK: readonly (readonly [number, number, number])[] = [
  [2.0, 1.0, COLOR.amber],
  [2.17, 0.88, COLOR.magenta],
  [2.17, 1.12, COLOR.cyan],
  [2.34, 0.76, COLOR.coral],
  [2.34, 1.0, COLOR.ink],
  [2.34, 1.24, COLOR.lilac],
];

const RAIL_SIGHTS = [0.75, 2.25];

function surface(u: number, v: number, w: number, d: number): number | null {
  const edge = Math.min(u, v, w - u, d - v);
  if (edge < RAIL) {
    const sight = RAIL_SIGHTS.some((s) => Math.abs(u - s) < 0.04) && edge > 0.07 && edge < 0.13;
    return sight ? RAIL_SIGHT : null;
  }
  if (edge < CUSHION_EDGE) {
    return CUSHION;
  }
  return (Math.floor(u * 6) + Math.floor(v * 6)) % 2 === 0 ? FELT : FELT_LIGHT;
}

function ball(box: Pixels, u: number, v: number, color: number): void {
  const p = topPoint(2, u, v);
  box.fillRect(p.x - 1, p.y - 1, 3, 2, color);
  box.set(p.x - 1, p.y - 1, COLOR.ivory);
  if (color === COLOR.ink) {
    box.fillRect(p.x, p.y - 1, 1, 1, COLOR.ivory);
  }
}

function pocket(box: Pixels, u: number, v: number): void {
  const p = topPoint(2, u, v);
  box.fillRect(p.x - 3, p.y - 1, 7, 3, COLOR.ink);
  box.fillRect(p.x - 2, p.y - 2, 5, 1, COLOR.ink);
  box.fillRect(p.x - 2, p.y + 2, 5, 1, COLOR.ink);
}

function cue(box: Pixels): void {
  const start = topPoint(2, 0.7, 1.0);
  for (let step = 0; step < 13; step += 1) {
    const color = step < 2 ? CUE_TIP : step > 8 ? CUE_BUTT : CUE_SHAFT;
    box.fillRect(start.x - 4 - step * 2, start.y - 2 - step, 2, 1, color);
    box.fillRect(start.x - 4 - step * 2, start.y - 1 - step, 2, 1, COLOR.ink);
  }
}

export function decoratePool(box: Pixels): void {
  paintTop(box, 3, 2, POOL_COLORS.top, (u, v) => surface(u, v, 3, 2));
  for (const [u, v] of POCKETS) {
    pocket(box, u, v);
  }
  for (const [u, v, color] of RACK) {
    ball(box, u, v, color);
  }
  ball(box, 0.95, 1.0, COLOR.ivory);
  cue(box);
}
