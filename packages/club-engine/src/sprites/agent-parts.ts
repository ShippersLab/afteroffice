import type { Accessory, Antenna, BodyStyle, Cell, HeadStyle } from "./agent-types";

const MONITOR_X = 2;
const MONITOR_Y = 3;
const TORSO_X = 3;
const TORSO_Y = 12;
const LEG_TOP = 17;
const LEG_BOTTOM = 17;
const FOOT_Y = 18;

export type ArmStyle = "down" | "hip" | "knee" | "up" | "cupHigh" | "cupLow";
export type Limb = { readonly shift: number; readonly lift: number };

const SCREEN_LINE = "fsssssssf";
const MONITOR: readonly string[] = [
  ".fffffff.",
  ...Array.from({ length: 7 }, (): string => SCREEN_LINE),
  ".fffffff.",
];
const ROUNDED: readonly string[] = MONITOR.map((row, index) =>
  index === 1 || index === 7 ? "ffsssssff" : row,
);

const HEAD_ROWS: Readonly<Record<HeadStyle, readonly string[]>> = {
  crt: MONITOR,
  rounded: ROUNDED,
  visor: MONITOR.map((row) => row.replace(/f/g, "A")),
};

const ANTENNA_TIP_X: Readonly<Record<Antenna, number>> = { straight: 6, left: 4, right: 8 };

const NOTE_CELLS: readonly Cell[] = [
  [10, 1, "N"],
  [11, 1, "N"],
  [11, 2, "N"],
];

function span(from: number, to: number): number[] {
  return Array.from({ length: to - from + 1 }, (_, index) => from + index);
}

function rowCells(x: number, y: number, rows: readonly string[]): Cell[] {
  return rows.flatMap((row, dy): Cell[] =>
    [...row].flatMap((ch, dx): Cell[] => (ch === "." ? [] : [[x + dx, y + dy, ch]])),
  );
}

function onRow(xs: readonly number[], y: number, ch: string): Cell[] {
  return xs.map((x): Cell => [x, y, ch]);
}

function onColumn(x: number, from: number, to: number, ch: string): Cell[] {
  return span(from, to).map((y): Cell => [x, y, ch]);
}

function block(xs: readonly number[], from: number, to: number, ch: string): Cell[] {
  return xs.flatMap((x) => onColumn(x, from, to, ch));
}

export function headCells(style: HeadStyle): Cell[] {
  return rowCells(MONITOR_X, MONITOR_Y, HEAD_ROWS[style]);
}

export function antennaCells(antenna: Antenna): Cell[] {
  const tip = ANTENNA_TIP_X[antenna];
  const bulb = span(tip - 1, tip + 1).map((x): Cell => [x, 1, "A"]);
  return [...bulb, [tip, 2, "k"]];
}

export function antennaTipX(antenna: Antenna): number {
  return ANTENNA_TIP_X[antenna];
}

export function torsoCells(): Cell[] {
  const body = rowCells(TORSO_X, TORSO_Y, [".bbbbb.", "bbbbbbb", "bbbbbbb", "bbbbbbb", "bbbbbbb"]);
  return [...body, [5, 13, "A"], [6, 13, "p"], [7, 13, "w"], ...onRow([5, 6, 7], 14, "p")];
}

function legColumns(side: "left" | "right", body: BodyStyle): number[] {
  if (body === "stout") {
    return side === "left" ? [4, 5] : [7, 8];
  }
  return side === "left" ? [4] : [8];
}

export function legCells(side: "left" | "right", body: BodyStyle, limb: Limb): Cell[] {
  const columns = legColumns(side, body).map((x) => x + limb.shift);
  const legs = span(LEG_TOP, LEG_BOTTOM - limb.lift).flatMap((y) => onRow(columns, y, "p"));
  return [...legs, ...onRow(columns, FOOT_Y - limb.lift, "k")];
}

export function sitLegCells(body: BodyStyle): Cell[] {
  const thigh = onRow(span(3, 9), LEG_TOP, "p");
  const feet = [...legColumns("left", body), ...legColumns("right", body)];
  return [...thigh, ...onRow(feet, FOOT_Y, "k")];
}

function shoulder(side: "left" | "right", outer: number): Cell[] {
  const inner = side === "left" ? 2 : 10;
  return [
    [inner, 12, "b"],
    [outer, 12, "w"],
  ];
}

export function armCells(side: "left" | "right", style: ArmStyle): Cell[] {
  const cols = side === "left" ? [1, 2] : [10, 11];
  const outer = side === "left" ? 1 : 11;
  switch (style) {
    case "down":
      return [...shoulder(side, outer), ...block(cols, 13, 14, "b"), ...onRow(cols, 15, "h")];
    case "hip":
      return [...shoulder(side, outer), ...onRow(cols, 13, "b"), ...onRow(cols, 14, "h")];
    case "knee":
      return [...shoulder(side, outer), ...block(cols, 13, 15, "b"), ...onRow(cols, 16, "h")];
    case "up":
      return [[outer, 4, "h"], ...onColumn(outer, 5, 9, "b")];
    case "cupHigh":
      return [[outer, 6, "W"], [outer, 7, "W"], [outer, 8, "h"], ...onColumn(outer, 9, 11, "b")];
    case "cupLow":
      return [
        [outer, 9, "W"],
        [outer, 10, "W"],
        [outer, 11, "h"],
        [outer, 12, "b"],
      ];
    default: {
      const unhandled: never = style;
      throw new Error(`Unhandled arm style: ${String(unhandled)}`);
    }
  }
}

export const NOTES: readonly Cell[] = NOTE_CELLS;

const ACCESSORY_CELLS: Readonly<Record<Accessory, readonly Cell[]>> = {
  none: [],
  shades: onRow(span(3, 9), MONITOR_Y, "A"),
  hat: onRow(span(4, 8), 2, "A"),
  headphones: [
    [1, 5, "A"],
    [1, 6, "A"],
    [11, 5, "A"],
    [11, 6, "A"],
  ],
  "glow-stick": [
    [11, 12, "A"],
    [11, 13, "A"],
    [11, 14, "A"],
  ],
};

export function accessoryCells(accessory: Accessory): readonly Cell[] {
  return ACCESSORY_CELLS[accessory];
}
