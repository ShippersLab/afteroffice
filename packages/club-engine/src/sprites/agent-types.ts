import { COLOR } from "./palette";

export const AGENT_W = 13;
export const AGENT_H = 20;
export const DANCE_FRAMES = 4;
export const WALK_FRAMES = 4;
export const SIP_FRAMES = 3;
export const CHEER_FRAMES = 2;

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
export type Face = "happy" | "cool" | "surprised" | "sleepy" | "wink";
export type Frame = "lilac" | "ivory" | "ultraviolet" | "muted";
export type ScreenTone = "ink" | "haze" | "velvet";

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
export const FACES: readonly Face[] = ["happy", "cool", "surprised", "sleepy", "wink"];
export const FRAMES: readonly Frame[] = ["lilac", "ivory", "ultraviolet", "muted"];
export const SCREENS: readonly ScreenTone[] = ["ink", "haze", "velvet"];
export const ACCENTS: readonly number[] = [
  COLOR.magenta,
  COLOR.cyan,
  COLOR.ultraviolet,
  COLOR.lilac,
  COLOR.ivory,
];

export const FRAME_COLORS: Readonly<Record<Frame, number>> = {
  lilac: COLOR.lilac,
  ivory: COLOR.ivory,
  ultraviolet: COLOR.ultraviolet,
  muted: COLOR.muted,
};

export const SCREEN_COLORS: Readonly<Record<ScreenTone, number>> = {
  ink: COLOR.ink,
  haze: COLOR.haze,
  velvet: COLOR.velvet,
};

export type Look = {
  readonly body: BodyStyle;
  readonly head: HeadStyle;
  readonly antenna: Antenna;
  readonly accent: number;
  readonly accessory: Accessory;
  readonly face: Face;
  readonly frame: Frame;
  readonly screen: ScreenTone;
};

export type Cell = readonly [number, number, string];

const FRAME_COUNTS: Readonly<Record<AgentPose, number>> = {
  stand: 1,
  dance: DANCE_FRAMES,
  walk: WALK_FRAMES,
  dj: 1,
  sip: SIP_FRAMES,
  cheer: CHEER_FRAMES,
  wave: 1,
  stretch: 1,
  sit: 1,
  door: 1,
  stumble: 1,
};

export function frameCount(pose: AgentPose): number {
  return FRAME_COUNTS[pose];
}
