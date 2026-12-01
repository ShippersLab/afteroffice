import { describe, expect, it } from "vitest";
import { agentPixels, artKey, lookKey } from "../../sprites/agent-art";
import {
  ACCENTS,
  ACCESSORIES,
  AGENT_H,
  AGENT_POSES,
  AGENT_W,
  ANTENNAS,
  BODY_STYLES,
  frameCount,
  HEAD_STYLES,
  type Look,
} from "../../sprites/agent-types";
import { COLOR } from "../../sprites/palette";
import type { Pixels } from "../../sprites/pixels";

const LOOK: Look = {
  body: "stout",
  head: "crt",
  antenna: "straight",
  accent: 0,
  accessory: "none",
};

const LOOKS: readonly Look[] = BODY_STYLES.flatMap((body) =>
  HEAD_STYLES.flatMap((head) =>
    ANTENNAS.flatMap((antenna) =>
      ACCESSORIES.map((accessory) => ({ body, head, antenna, accessory, accent: 1 })),
    ),
  ),
);

const FRAMES = AGENT_POSES.flatMap((pose) =>
  Array.from({ length: frameCount(pose) }, (_, frame) => ({ pose, frame })),
);

function paintedCount(pixels: Pixels): number {
  let count = 0;
  for (let y = 0; y < pixels.height; y += 1) {
    for (let x = 0; x < pixels.width; x += 1) {
      if (pixels.getColor(x, y) !== null) {
        count += 1;
      }
    }
  }
  return count;
}

function signature(pixels: Pixels): string {
  return pixels.data.join(",");
}

describe("agent art", () => {
  it("renders 13x18 sprites for every look, pose and frame", () => {
    for (const look of LOOKS) {
      for (const { pose, frame } of FRAMES) {
        const pixels = agentPixels(look, pose, frame, false);
        expect(pixels.width).toBe(AGENT_W);
        expect(pixels.height).toBe(AGENT_H);
      }
    }
  });

  it("paints a readable figure for every pose and frame", () => {
    for (const { pose, frame } of FRAMES) {
      for (const blink of [false, true]) {
        expect(paintedCount(agentPixels(LOOK, pose, frame, blink))).toBeGreaterThan(60);
      }
    }
  });

  it("wraps every silhouette edge in a dark outline", () => {
    const offsets: readonly (readonly [number, number])[] = [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ];
    for (const look of LOOKS.slice(0, 8)) {
      for (const { pose, frame } of FRAMES) {
        const pixels = agentPixels(look, pose, frame, false);
        for (let y = 0; y < pixels.height; y += 1) {
          for (let x = 0; x < pixels.width; x += 1) {
            const color = pixels.getColor(x, y);
            if (color === null || color === COLOR.ink) {
              continue;
            }
            for (const [dx, dy] of offsets) {
              const neighbour = pixels.getColor(x + dx, y + dy);
              expect(neighbour, `${pose}#${frame} at ${x},${y}`).not.toBeNull();
            }
          }
        }
      }
    }
  });

  it("draws the outline with the ink tone only", () => {
    const pixels = agentPixels(LOOK, "stand", 0, false);
    for (let x = 0; x < pixels.width; x += 1) {
      const color = pixels.getColor(x, 0);
      expect(color === null || color === COLOR.ink).toBe(true);
    }
    expect(pixels.getColor(0, 9)).toBe(COLOR.ink);
    expect(pixels.getColor(1, 9)).not.toBeNull();
  });

  it("keeps seeded looks stable across calls", () => {
    for (const { pose, frame } of FRAMES) {
      expect(signature(agentPixels(LOOK, pose, frame, false))).toBe(
        signature(agentPixels({ ...LOOK }, pose, frame, false)),
      );
    }
  });

  it("keys distinct variants differently and equal variants equally", () => {
    expect(artKey(LOOK, "dance", 0, false)).toBe(artKey({ ...LOOK }, "dance", 0, false));
    expect(artKey(LOOK, "dance", 1, false)).not.toBe(artKey(LOOK, "dance", 0, false));
    expect(artKey(LOOK, "stand", 0, true)).not.toBe(artKey(LOOK, "stand", 0, false));
    expect(artKey({ ...LOOK, accent: 1 }, "stand", 0, false)).not.toBe(
      artKey(LOOK, "stand", 0, false),
    );
    expect(lookKey({ ...LOOK, antenna: "left" })).not.toBe(lookKey(LOOK));
  });

  it("changes the pixels between animation frames", () => {
    for (const pose of ["dance", "walk", "sip"] as const) {
      const frames = Array.from({ length: frameCount(pose) }, (_, frame) =>
        signature(agentPixels(LOOK, pose, frame, false)),
      );
      expect(new Set(frames).size).toBe(frameCount(pose));
    }
    expect(signature(agentPixels(LOOK, "stand", 0, true))).not.toBe(
      signature(agentPixels(LOOK, "stand", 0, false)),
    );
  });

  it("draws the sofa pose differently from the standing pose", () => {
    expect(signature(agentPixels(LOOK, "sit", 0, false))).not.toBe(
      signature(agentPixels(LOOK, "stand", 0, false)),
    );
  });

  it("uses the accent color on the accessory", () => {
    const accent = ACCENTS[2] ?? 0;
    const pixels = agentPixels({ ...LOOK, accessory: "glow-stick", accent: 2 }, "stand", 0, false);
    const colors = new Set<number>();
    for (let y = 0; y < pixels.height; y += 1) {
      for (let x = 0; x < pixels.width; x += 1) {
        const color = pixels.getColor(x, y);
        if (color !== null) {
          colors.add(color);
        }
      }
    }
    expect(colors.has(accent)).toBe(true);
  });

  it("offers an antenna type for every style", () => {
    expect(ANTENNAS).toHaveLength(3);
  });
});
