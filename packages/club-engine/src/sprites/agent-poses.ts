import { type ArmStyle, armCells, type Limb, legCells, NOTES, sitLegCells } from "./agent-parts";
import type { AgentPose, BodyStyle, Cell } from "./agent-types";

type Legs = readonly [Limb, Limb] | "sit";
type Figure = {
  readonly left: ArmStyle;
  readonly right: ArmStyle;
  readonly legs: Legs;
  readonly notes?: boolean;
};

const REST: Limb = { shift: 0, lift: 0 };
const LIFT: Limb = { shift: 0, lift: 1 };
const STAND: Figure = { left: "down", right: "down", legs: [REST, REST] };

const FIGURES: Readonly<Record<AgentPose, readonly Figure[]>> = {
  stand: [STAND],
  dance: [
    { left: "up", right: "up", legs: [REST, REST] },
    { left: "hip", right: "down", legs: [REST, REST], notes: true },
    { left: "up", right: "up", legs: [LIFT, LIFT] },
    { left: "down", right: "hip", legs: [REST, REST], notes: true },
  ],
  walk: [
    {
      left: "hip",
      right: "down",
      legs: [
        { shift: -1, lift: 0 },
        { shift: 1, lift: 1 },
      ],
    },
    STAND,
    {
      left: "down",
      right: "hip",
      legs: [
        { shift: 1, lift: 1 },
        { shift: -1, lift: 0 },
      ],
    },
    { left: "down", right: "down", legs: [LIFT, REST] },
  ],
  dj: [{ left: "hip", right: "hip", legs: [REST, REST] }],
  sip: [
    { left: "down", right: "cupHigh", legs: [REST, REST] },
    { left: "down", right: "cupLow", legs: [REST, REST] },
  ],
  cheer: [{ left: "up", right: "up", legs: [REST, REST] }],
  wave: [{ left: "hip", right: "up", legs: [REST, REST] }],
  stretch: [
    {
      left: "up",
      right: "up",
      legs: [
        { shift: -1, lift: 0 },
        { shift: 1, lift: 0 },
      ],
    },
  ],
  sit: [{ left: "down", right: "down", legs: "sit" }],
  door: [{ left: "up", right: "down", legs: [REST, REST] }],
  stumble: [
    {
      left: "up",
      right: "hip",
      legs: [
        { shift: -1, lift: 1 },
        { shift: 1, lift: 0 },
      ],
    },
  ],
};

function figureFor(pose: AgentPose, frame: number): Figure {
  const figures = FIGURES[pose];
  return figures[frame % figures.length] ?? STAND;
}

function legsFor(body: BodyStyle, legs: Legs): Cell[] {
  if (legs === "sit") {
    return sitLegCells(body);
  }
  const [left, right] = legs;
  return [...legCells("left", body, left), ...legCells("right", body, right)];
}

export function poseCells(pose: AgentPose, frame: number, body: BodyStyle): Cell[] {
  const figure = figureFor(pose, frame);
  return [
    ...legsFor(body, figure.legs),
    ...armCells("left", body, figure.left),
    ...armCells("right", body, figure.right),
    ...(figure.notes ? NOTES : []),
  ];
}
