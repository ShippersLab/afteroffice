import type { Cell } from "./agent-types";
import { AGENT_H, AGENT_W } from "./agent-types";
import { COLOR } from "./palette";
import { Pixels } from "./pixels";

type Material = { readonly base: number; readonly shaded: boolean };
type Shade = 0 | 1 | 2;
export type FigureTones = {
  readonly body: number;
  readonly frame: number;
  readonly screen: number;
  readonly accent: number;
};

const LIGHT_MIX = 0.35;
const SHADOW_MIX = 0.4;

function mix(from: number, to: number, amount: number): number {
  const channel = (shift: number): number => {
    const a = (from >> shift) & 255;
    const b = (to >> shift) & 255;
    return Math.round(a + (b - a) * amount);
  };
  return (channel(16) << 16) | (channel(8) << 8) | channel(0);
}

function tones(base: number): readonly [number, number, number] {
  return [mix(base, 0xffffff, LIGHT_MIX), base, mix(base, COLOR.ink, SHADOW_MIX)];
}

function materials(figure: FigureTones): Readonly<Record<string, Material>> {
  return {
    b: { base: figure.body, shaded: true },
    f: { base: figure.frame, shaded: true },
    s: { base: figure.screen, shaded: false },
    h: { base: COLOR.lilac, shaded: true },
    k: { base: COLOR.lilac, shaded: true },
    p: { base: COLOR.haze, shaded: true },
    W: { base: COLOR.ivory, shaded: true },
    A: { base: figure.accent, shaded: false },
    w: { base: COLOR.ivory, shaded: false },
    N: { base: COLOR.cyan, shaded: false },
  };
}

type Grid = (string | null)[][];

function gridFrom(cells: readonly Cell[]): Grid {
  const grid: Grid = Array.from({ length: AGENT_H }, () =>
    Array<string | null>(AGENT_W).fill(null),
  );
  for (const [x, y, ch] of cells) {
    const row = grid[y];
    if (row && x >= 0 && x < AGENT_W) {
      row[x] = ch;
    }
  }
  return grid;
}

function painted(grid: Grid, x: number, y: number): boolean {
  return (grid[y]?.[x] ?? null) !== null;
}

function shadeAt(grid: Grid, x: number, y: number): Shade {
  if (!painted(grid, x, y + 1)) {
    return 2;
  }
  if (!painted(grid, x - 1, y) || !painted(grid, x, y - 1)) {
    return 0;
  }
  return painted(grid, x + 1, y) ? 1 : 2;
}

function colorOf(
  grid: Grid,
  x: number,
  y: number,
  palette: Readonly<Record<string, Material>>,
): number | null {
  const ch = grid[y]?.[x] ?? null;
  if (ch === null) {
    return null;
  }
  const material = palette[ch];
  if (!material) {
    return null;
  }
  if (!material.shaded) {
    return material.base;
  }
  return tones(material.base)[shadeAt(grid, x, y)];
}

function withOutline(colors: (number | null)[][]): (number | null)[][] {
  const at = (x: number, y: number): number | null => colors[y]?.[x] ?? null;
  const outlined = colors.map((row) => [...row]);
  for (let y = 0; y < AGENT_H; y += 1) {
    for (let x = 0; x < AGENT_W; x += 1) {
      const edge = [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)].some(
        (color) => color !== null,
      );
      const row = outlined[y];
      if (row && at(x, y) === null && edge) {
        row[x] = COLOR.ink;
      }
    }
  }
  return outlined;
}

export function compileFigure(cells: readonly Cell[], figure: FigureTones): Pixels {
  const grid = gridFrom(cells);
  const palette = materials(figure);
  const colors = grid.map((row, y) => row.map((_, x) => colorOf(grid, x, y, palette)));
  const outlined = withOutline(colors);
  const pixels = new Pixels(AGENT_W, AGENT_H);
  outlined.forEach((row, y) =>
    row.forEach((color, x) => {
      if (color !== null) {
        pixels.set(x, y, color);
      }
    }),
  );
  return pixels;
}
