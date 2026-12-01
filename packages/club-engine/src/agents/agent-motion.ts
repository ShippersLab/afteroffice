import {
  type AgentPose,
  CHEER_FRAMES,
  DANCE_FRAMES,
  SIP_FRAMES,
  WALK_FRAMES,
} from "../sprites/agent-types";
import type { ActivityKind } from "../state/activities";

const WALK_STEP_MS = 140;
const SIP_STEP_MS = 600;
const CHEER_STEP_MS = 400;
const BLINK_PERIOD_MS = 3600;
const BLINK_MS = 140;
const BLINK_PHASE_MS = 900;
const BOB_PERIOD_MS = 500;
const BOUNCE_PX = 3;

export function danceFrame(timeMs: number, beatMs: number, reducedMotion: boolean): number {
  return reducedMotion ? 0 : Math.floor(timeMs / beatMs) % DANCE_FRAMES;
}

export function danceBounce(frame: number, reducedMotion: boolean): number {
  return reducedMotion || frame % 2 !== 0 ? 0 : BOUNCE_PX;
}

export function walkFrame(timeMs: number, reducedMotion: boolean): number {
  return reducedMotion ? 0 : Math.floor(timeMs / WALK_STEP_MS) % WALK_FRAMES;
}

export function sipFrame(timeMs: number, reducedMotion: boolean): number {
  return reducedMotion ? 0 : Math.floor(timeMs / SIP_STEP_MS) % SIP_FRAMES;
}

export function cheerFrame(timeMs: number, reducedMotion: boolean): number {
  return reducedMotion ? 0 : Math.floor(timeMs / CHEER_STEP_MS) % CHEER_FRAMES;
}

export function cheerHop(frame: number, reducedMotion: boolean): number {
  return reducedMotion || frame % 2 === 0 ? 0 : BOUNCE_PX;
}

export function blinkOn(timeMs: number, parity: number, reducedMotion: boolean): boolean {
  if (reducedMotion) {
    return false;
  }
  return (timeMs + parity * BLINK_PHASE_MS) % BLINK_PERIOD_MS < BLINK_MS;
}

export function antennaBob(timeMs: number, reducedMotion: boolean): number {
  return reducedMotion ? 0 : Math.floor(timeMs / BOB_PERIOD_MS) % 2;
}

const ACTIVITY_POSE: Readonly<Record<ActivityKind, AgentPose>> = {
  pool: "stand",
  seat: "sit",
  "vip-seat": "sit",
  drink: "sip",
  toast: "cheer",
  dance: "dance",
};

const ACTIVITY_LIFT: Readonly<Record<ActivityKind, number>> = {
  pool: 0,
  seat: -6,
  "vip-seat": 0,
  drink: -8,
  toast: -8,
  dance: 0,
};

export function poseForActivity(kind: ActivityKind): AgentPose {
  return ACTIVITY_POSE[kind];
}

export function liftForActivity(kind: ActivityKind): number {
  return ACTIVITY_LIFT[kind];
}
