import type { AgentState } from "@afteroffice/core";
import { hashString } from "../mathematics/rng";
import {
  ACCENTS,
  ACCESSORIES,
  type AgentPose,
  ANTENNAS,
  BODY_STYLES,
  FACES,
  FRAMES,
  HEAD_STYLES,
  type Look,
  SCREENS,
} from "../sprites/agent-types";

export type Appearance = Look;

const SWAP_MIN_MS = 30_000;
const SWAP_SPAN_MS = 60_000;

function roll(id: string, salt: string, options: number): number {
  return hashString(`${id}:${salt}`) % options;
}

export function appearanceFor(id: string): Appearance {
  return {
    body: BODY_STYLES[roll(id, "body", BODY_STYLES.length)] ?? "stout",
    head: HEAD_STYLES[roll(id, "head", HEAD_STYLES.length)] ?? "crt",
    antenna: ANTENNAS[roll(id, "antenna", ANTENNAS.length)] ?? "straight",
    accent: roll(id, "accent", ACCENTS.length),
    accessory: ACCESSORIES[roll(id, "accessory", ACCESSORIES.length)] ?? "none",
    face: FACES[roll(id, "face", FACES.length)] ?? "happy",
    frame: FRAMES[roll(id, "frame", FRAMES.length)] ?? "lilac",
    screen: SCREENS[roll(id, "screen", SCREENS.length)] ?? "ink",
  };
}

export function swapPeriodMs(id: string): number {
  return SWAP_MIN_MS + roll(id, "period", SWAP_SPAN_MS + 1);
}

export function appearanceAt(id: string, timeMs: number, reducedMotion: boolean): Appearance {
  const base = appearanceFor(id);
  if (reducedMotion) {
    return base;
  }
  const bucket = Math.floor(timeMs / swapPeriodMs(id));
  const choice = hashString(`${id}:${bucket}`);
  if (choice % 3 === 1) {
    const accessory = ACCESSORIES[(choice >>> 2) % ACCESSORIES.length] ?? "none";
    return { ...base, accessory };
  }
  if (choice % 3 === 2) {
    const step = 1 + ((choice >>> 2) % (ACCENTS.length - 1));
    return { ...base, accent: (base.accent + step) % ACCENTS.length };
  }
  return base;
}

export function poseForState(state: AgentState): AgentPose {
  switch (state) {
    case "dancing":
      return "dance";
    case "dj-booth":
      return "dj";
    case "at-the-bar":
      return "sip";
    case "asleep-on-the-sofa":
      return "sit";
    case "stuck-at-the-door":
      return "door";
    case "spilled-drink":
      return "stumble";
    default: {
      const unhandled: never = state;
      throw new Error(`Unhandled agent state: ${String(unhandled)}`);
    }
  }
}

export function seatOffset(state: AgentState, vip: boolean): number {
  if (vip) {
    return 0;
  }
  if (state === "at-the-bar") {
    return -8;
  }
  if (state === "asleep-on-the-sofa") {
    return -6;
  }
  return 0;
}
