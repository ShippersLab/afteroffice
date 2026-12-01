import type { Accessory, Antenna, BodyStyle, Cell, HeadStyle } from "./agent-types";

const HEAD_X = 3;
const HEAD_Y = 3;
const TORSO_X = 4;
const TORSO_Y = 9;
const HIP_Y = 13;
const LEG_TOP = 14;
const LEG_BOTTOM = 15;
const FOOT_Y = 16;

export type ArmStyle = "down" | "hip" | "up" | "cupHigh" | "cupLow";
export type Limb = { readonly shift: number; readonly lift: number };

const HEAD_ROWS: Readonly<Record<HeadStyle, readonly string[]>> = {
  crt: ["kkkkkkk", "kewewek", "kewewek", "kkkkkkk", "kkeeekk", "kkkkkkk"],
  rounded: [".kkkkk.", "kkkkkkk", "kkwkwkk", "kkkkkkk", "kkeeekk", ".kkkkk."],
  visor: ["kkkkkkk", "eweeewe", "kkkkkkk", "kkkkkkk", "kkeeekk", "kkkkkkk"],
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

export function headCells(style: HeadStyle, closed: boolean): Cell[] {
  const cells = rowCells(HEAD_X, HEAD_Y, HEAD_ROWS[style]).map(
    ([x, y, ch]): Cell => (closed && ch === "w" ? [x, y, "e"] : [x, y, ch]),
  );
  return cells;
}

export function antennaCells(antenna: Antenna): Cell[] {
  const x = ANTENNA_TIP_X[antenna];
  return [
    [x, 1, "X"],
    [x, 2, "k"],
  ];
}

export function antennaTipX(antenna: Antenna): number {
  return ANTENNA_TIP_X[antenna];
}

export function torsoCells(): Cell[] {
  const chest: Cell[] = [
    [6, 10, "C"],
    [5, 11, "w"],
    [7, 11, "w"],
  ];
  const body = rowCells(TORSO_X, TORSO_Y, ["ttttt", "ttttt", "ttttt", "ttttt"]);
  return [...body, ...onRow(span(TORSO_X, 12 - TORSO_X), HIP_Y, "p"), ...chest];
}

function legColumns(side: "left" | "right", body: BodyStyle): number[] {
  if (body === "stout") {
    return side === "left" ? [4, 5] : [7, 8];
  }
  return side === "left" ? [5] : [7];
}

export function legCells(side: "left" | "right", body: BodyStyle, limb: Limb): Cell[] {
  const columns = legColumns(side, body).map((x) => x + limb.shift);
  const legs = span(LEG_TOP, LEG_BOTTOM - limb.lift).flatMap((y) => onRow(columns, y, "p"));
  return [...legs, ...onRow(columns, FOOT_Y - limb.lift, "k")];
}

export function sitLegCells(body: BodyStyle): Cell[] {
  const thigh = onRow(span(TORSO_X, 12 - TORSO_X), LEG_TOP, "p");
  const shins = [...legColumns("left", body), ...legColumns("right", body)];
  return [...thigh, ...onRow(shins, LEG_BOTTOM, "p"), ...onRow(shins, FOOT_Y, "k")];
}

function armColumns(side: "left" | "right", body: BodyStyle): number[] {
  const outer = body === "stout" ? [1, 2] : [1];
  return side === "left" ? outer : outer.map((x) => 12 - x);
}

export function armCells(side: "left" | "right", body: BodyStyle, style: ArmStyle): Cell[] {
  const cols = armColumns(side, body);
  const outer = side === "left" ? Math.min(...cols) : Math.max(...cols);
  const inner = side === "left" ? Math.max(...cols) + 1 : Math.min(...cols) - 1;
  const shoulder = onRow(cols, 9, "p");
  switch (style) {
    case "down":
      return [
        ...shoulder,
        ...onRow(cols, 10, "t"),
        ...onRow(cols, 11, "t"),
        ...onRow(cols, 12, "t"),
        ...onRow(cols, 13, "k"),
      ];
    case "hip":
      return [...shoulder, ...onRow(cols, 10, "t"), ...onRow(cols, 11, "t"), [inner, 12, "k"]];
    case "up":
      return [
        [outer, 5, "k"],
        [outer, 6, "t"],
        [outer, 7, "t"],
        [outer, 8, "t"],
        [outer, 9, "p"],
      ];
    case "cupHigh":
      return [
        ...shoulder,
        ...onRow(cols, 10, "t"),
        ...onRow(cols, 11, "C"),
        ...onRow(cols, 12, "W"),
      ];
    case "cupLow":
      return [
        ...shoulder,
        ...onRow(cols, 10, "t"),
        ...onRow(cols, 11, "t"),
        ...onRow(cols, 12, "t"),
        ...onRow(cols, 13, "k"),
        ...onRow(cols, 14, "C"),
        ...onRow(cols, 15, "W"),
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
  shades: onRow(span(3, 9), 4, "X"),
  hat: onRow(span(3, 9), 2, "X"),
  headphones: [...onRow(span(3, 9), 2, "X"), [2, 4, "X"], [2, 5, "X"], [10, 4, "X"], [10, 5, "X"]],
  "glow-stick": [
    [11, 13, "X"],
    [11, 14, "X"],
  ],
};

export function accessoryCells(accessory: Accessory): readonly Cell[] {
  return ACCESSORY_CELLS[accessory];
}
