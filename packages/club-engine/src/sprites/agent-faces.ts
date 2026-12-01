import type { Cell, Face } from "./agent-types";

const LID_ROW_MAX = 6;
const LIDS: readonly Cell[] = [
  [4, 6, "N"],
  [5, 6, "N"],
  [7, 6, "N"],
  [8, 6, "N"],
];

const SMILE: readonly Cell[] = [
  [4, 8, "N"],
  [5, 9, "N"],
  [6, 9, "N"],
  [7, 9, "N"],
  [8, 8, "N"],
];

const OPEN_LEFT_EYE: readonly Cell[] = [
  [4, 5, "w"],
  [5, 5, "N"],
  [4, 6, "N"],
  [5, 6, "N"],
];

const OPEN_RIGHT_EYE: readonly Cell[] = [
  [7, 5, "w"],
  [8, 5, "N"],
  [7, 6, "N"],
  [8, 6, "N"],
];

const FACES: Readonly<Record<Face, readonly Cell[]>> = {
  happy: [...OPEN_LEFT_EYE, ...OPEN_RIGHT_EYE, ...SMILE],
  cool: [
    [4, 5, "N"],
    [5, 5, "N"],
    [6, 5, "N"],
    [7, 5, "N"],
    [8, 5, "N"],
    [5, 8, "N"],
    [6, 8, "N"],
    [7, 8, "N"],
  ],
  surprised: [
    [4, 4, "N"],
    [5, 4, "N"],
    [4, 5, "w"],
    [5, 5, "N"],
    [4, 6, "N"],
    [5, 6, "N"],
    [7, 4, "N"],
    [8, 4, "N"],
    [7, 5, "w"],
    [8, 5, "N"],
    [7, 6, "N"],
    [8, 6, "N"],
    [5, 8, "N"],
    [6, 8, "N"],
    [5, 9, "N"],
    [6, 9, "N"],
  ],
  sleepy: [
    [4, 5, "k"],
    [5, 5, "k"],
    [7, 5, "k"],
    [8, 5, "k"],
    ...LIDS,
    [5, 9, "N"],
    [6, 9, "N"],
    [7, 9, "N"],
  ],
  wink: [...OPEN_LEFT_EYE, [7, 6, "N"], [8, 6, "N"], ...SMILE],
};

const CHEEKS: readonly Cell[] = [
  [3, 9, "A"],
  [9, 9, "A"],
];

export function faceCells(face: Face, closed: boolean): Cell[] {
  if (!closed) {
    return [...FACES[face], ...CHEEKS];
  }
  return [...FACES[face].filter(([, y]) => y > LID_ROW_MAX), ...LIDS, ...CHEEKS];
}
