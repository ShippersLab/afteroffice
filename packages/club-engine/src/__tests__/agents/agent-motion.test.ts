import { describe, expect, it } from "vitest";
import {
  antennaBob,
  blinkOn,
  cheerFrame,
  cheerHop,
  danceBounce,
  danceFrame,
  liftForActivity,
  poseForActivity,
  sipFrame,
  walkFrame,
} from "../../agents/agent-motion";
import { DANCE_FRAMES, WALK_FRAMES } from "../../sprites/agent-types";
import type { ActivityKind } from "../../state/activities";

const ACTIVITY_KINDS: readonly ActivityKind[] = [
  "pool",
  "seat",
  "vip-seat",
  "drink",
  "toast",
  "dance",
];

const TIMES = Array.from({ length: 500 }, (_, index) => index * 137);

describe("agent motion", () => {
  it("cycles dance frames through every frame of the loop", () => {
    const seen = new Set(TIMES.map((t) => danceFrame(t, 250, false)));
    expect(seen.size).toBe(DANCE_FRAMES);
  });

  it("cycles walk frames through every frame of the loop", () => {
    const seen = new Set(TIMES.map((t) => walkFrame(t, false)));
    expect(seen.size).toBe(WALK_FRAMES);
  });

  it("bounces on the beat frames only", () => {
    expect(danceBounce(0, false)).toBeGreaterThan(0);
    expect(danceBounce(1, false)).toBe(0);
  });

  it("blinks at some times", () => {
    expect(TIMES.some((t) => blinkOn(t, 0, false))).toBe(true);
  });

  it("stops every animation under reduced motion", () => {
    for (const t of TIMES) {
      expect(danceFrame(t, 250, true)).toBe(0);
      expect(walkFrame(t, true)).toBe(0);
      expect(danceBounce(danceFrame(t, 250, true), true)).toBe(0);
      expect(blinkOn(t, 1, true)).toBe(false);
      expect(antennaBob(t, true)).toBe(0);
    }
  });
});

describe("sip frames", () => {
  it("cycles the cup through every sip frame", () => {
    const seen = new Set(TIMES.map((t) => sipFrame(t, false)));
    expect(seen).toEqual(new Set([0, 1, 2]));
  });

  it("cycles the cheer through two frames and holds under reduced motion", () => {
    expect(new Set(TIMES.map((t) => cheerFrame(t, false)))).toEqual(new Set([0, 1]));
    for (const t of TIMES) {
      expect(cheerFrame(t, true)).toBe(0);
      expect(cheerHop(1, true)).toBe(0);
    }
  });

  it("holds the first frame under reduced motion", () => {
    for (const t of TIMES) {
      expect(sipFrame(t, true)).toBe(0);
    }
  });
});

describe("activity poses", () => {
  it("maps every activity to a pose", () => {
    expect(ACTIVITY_KINDS.map(poseForActivity)).toEqual([
      "stand",
      "sit",
      "sit",
      "sip",
      "cheer",
      "dance",
    ]);
  });

  it("keeps seated activities at a fixed lift", () => {
    expect(liftForActivity("seat")).toBeLessThan(0);
    expect(liftForActivity("vip-seat")).toBe(0);
    expect(liftForActivity("pool")).toBe(0);
  });

  it("holds the activity frame still under reduced motion", () => {
    for (const t of TIMES) {
      expect(danceFrame(t, 250, true)).toBe(0);
      expect(sipFrame(t, true)).toBe(0);
      expect(danceBounce(danceFrame(t, 250, true), true)).toBe(0);
    }
  });
});
