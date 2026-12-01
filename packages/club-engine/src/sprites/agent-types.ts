import { COLOR } from "./palette";

export const AGENT_W = 13;
export const AGENT_H = 18;
export const DANCE_FRAMES = 4;
export const WALK_FRAMES = 4;
export const SIP_FRAMES = 2;

export const AGENT_POSES = [
  "stand",
  "dance",
  "walk",
  "dj",
  "sip",
  "cheer",
  "wave",
  "stretch",
  "sit",
  "door",
  "stumble",
] as const;

export type AgentPose = (typeof AGENT_POSES)[number];
export type Accessory = "none" | "shades" | "hat" | "headphones" | "glow-stick";
export type HeadStyle = "crt" | "rounded" | "visor";
export type BodyStyle = "stout" | "lanky";
export type Antenna = "straight" | "left" | "right";

export const ACCESSORIES: readonly Accessory[] = [
  "none",
  "shades",
  "hat",
  "headphones",
  "glow-stick",
];
export const HEAD_STYLES: readonly HeadStyle[] = ["crt", "rounded", "visor"];
export const BODY_STYLES: readonly BodyStyle[] = ["stout", "lanky"];
export const ANTENNAS: readonly Antenna[] = ["straight", "left", "right"];
export const ACCENTS: readonly number[] = [
  COLOR.magenta,
  COLOR.cyan,
  COLOR.ultraviolet,
  COLOR.lilac,
  COLOR.ivory,
];

export type Look = {
  readonly body: BodyStyle;
  readonly head: HeadStyle;
  readonly antenna: Antenna;
  readonly accent: number;
  readonly accessory: Accessory;
};

export type Cell = readonly [number, number, string];

const FRAME_COUNTS: Readonly<Record<AgentPose, number>> = {
  stand: 1,
  dance: DANCE_FRAMES,
  walk: WALK_FRAMES,
  dj: 1,
  sip: SIP_FRAMES,
  cheer: 1,
  wave: 1,
  stretch: 1,
  sit: 1,
  door: 1,
  stumble: 1,
};

export function frameCount(pose: AgentPose): number {
  return FRAME_COUNTS[pose];
}
