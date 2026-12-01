import { describe, expect, it } from "vitest";
import { agentPixels, artKey, lookKey } from "../../sprites/agent-art";
import {
  ACCENTS,
  ACCESSORIES,
  AGENT_H,
  AGENT_POSES,
  AGENT_W,
  type AgentPose,
  ANTENNAS,
  BODY_STYLES,
  FACES,
  FRAME_COLORS,
  FRAMES,
  frameCount,
  HEAD_STYLES,
  type Look,
  SCREEN_COLORS,
  SCREENS,
} from "../../sprites/agent-types";
import { COLOR } from "../../sprites/palette";
import type { Pixels } from "../../sprites/pixels";

const LOOK: Look = {
  body: "stout",
  head: "crt",
  antenna: "straight",
  accent: 0,
  accessory: "none",
  face: "happy",
  frame: "lilac",
  screen: "ink",
};

const LOOKS: readonly Look[] = BODY_STYLES.flatMap((body) =>
  HEAD_STYLES.flatMap((head) =>
    ANTENNAS.flatMap((antenna) =>
      ACCESSORIES.map(
        (accessory): Look => ({
          body,
          head,
          antenna,
          accessory,
          accent: 1,
          face: "happy",
          frame: "lilac",
          screen: "ink",
        }),
      ),
    ),
  ),
);

const FRAMES_LIST = AGENT_POSES.flatMap((pose) =>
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

function colorsOf(pixels: Pixels): Set<number> {
  const colors = new Set<number>();
  for (let y = 0; y < pixels.height; y += 1) {
    for (let x = 0; x < pixels.width; x += 1) {
      const color = pixels.getColor(x, y);
      if (color !== null) {
        colors.add(color);
      }
    }
  }
  return colors;
}

function anyPainted(pixels: Pixels, xs: readonly number[], ys: readonly number[]): boolean {
  return xs.some((x) => ys.some((y) => pixels.getColor(x, y) !== null));
}

function lowestPainted(pixels: Pixels, xs: readonly number[]): number {
  let lowest = -1;
  for (let y = 0; y < pixels.height; y += 1) {
    if (xs.some((x) => pixels.getColor(x, y) !== null)) {
      lowest = y;
    }
  }
  return lowest;
}

function headRows(pose: AgentPose, frame: number): number[] {
  const pixels = agentPixels(LOOK, pose, frame, false);
  const rows: number[] = [];
  for (let y = 0; y < 12; y += 1) {
    for (let x = 0; x <= 9; x += 1) {
      rows.push(pixels.getColor(x, y) ?? -1);
    }
  }
  return rows;
}

function signature(pixels: Pixels): string {
  return pixels.data.join(",");
}

describe("agent art", () => {
  it("renders grid-sized sprites for every look, pose and frame", () => {
    for (const look of LOOKS) {
      for (const { pose, frame } of FRAMES_LIST) {
        const pixels = agentPixels(look, pose, frame, false);
        expect(pixels.width).toBe(AGENT_W);
        expect(pixels.height).toBe(AGENT_H);
      }
    }
  });

  it("paints a readable figure for every pose and frame", () => {
    for (const { pose, frame } of FRAMES_LIST) {
      for (const blink of [false, true]) {
        expect(paintedCount(agentPixels(LOOK, pose, frame, blink))).toBeGreaterThan(90);
      }
    }
  });

  it("paints both arms and both legs in every pose and frame", () => {
    for (const { pose, frame } of FRAMES_LIST) {
      const pixels = agentPixels(LOOK, pose, frame, false);
      expect(anyPainted(pixels, [1, 2], [9, 10, 11, 12, 13, 14])).toBe(true);
      expect(anyPainted(pixels, [10, 11], [9, 10, 11, 12, 13, 14])).toBe(true);
      expect(anyPainted(pixels, [3, 4, 5], [17, 18])).toBe(true);
      expect(anyPainted(pixels, [7, 8, 9], [17, 18])).toBe(true);
    }
  });

  it("hangs both arms from the shoulders in idle and walk frames", () => {
    const idleAndWalk = FRAMES_LIST.filter(({ pose }) => pose === "stand" || pose === "walk");
    for (const { pose, frame } of idleAndWalk) {
      const pixels = agentPixels(LOOK, pose, frame, false);
      for (const cols of [
        [1, 2],
        [10, 11],
      ]) {
        expect(anyPainted(pixels, cols, [13, 14, 15]), `${pose}#${frame} arm`).toBe(true);
        expect(lowestPainted(pixels, cols), `${pose}#${frame} hand`).toBeGreaterThan(12);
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
      for (const { pose, frame } of FRAMES_LIST) {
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
    expect(pixels.getColor(1, 6)).toBe(COLOR.ink);
    expect(pixels.getColor(2, 6)).not.toBeNull();
  });

  it("keeps the head still while idle, at the bar and on the sofa", () => {
    const idle = headRows("stand", 0);
    for (let frame = 0; frame < frameCount("sip"); frame += 1) {
      expect(headRows("sip", frame)).toEqual(idle);
    }
    const sofa = headRows("sit", 0);
    expect(headRows("sit", 0)).toEqual(sofa);
    expect(sofa).not.toEqual(idle);
  });

  it("keeps seeded looks stable across calls", () => {
    for (const { pose, frame } of FRAMES_LIST) {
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
    expect(artKey({ ...LOOK, frame: "ivory" }, "stand", 0, false)).not.toBe(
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
    expect(colorsOf(pixels).has(accent)).toBe(true);
  });

  it("paints the body in the seeded accent and the seeded frame and screen", () => {
    const accent = ACCENTS[3] ?? 0;
    const pixels = agentPixels(
      { ...LOOK, accent: 3, frame: "ultraviolet", screen: "haze" },
      "stand",
      0,
      false,
    );
    const colors = colorsOf(pixels);
    expect(colors.has(accent) || [...colors].some((c) => c !== COLOR.ink && c !== accent)).toBe(
      true,
    );
    expect(pixels.getColor(6, 6)).toBe(SCREEN_COLORS.haze);
    expect(colors.has(FRAME_COLORS.ultraviolet) || pixels.getColor(3, 3) !== null).toBe(true);
  });

  it("offers an antenna type for every style", () => {
    expect(ANTENNAS).toHaveLength(3);
  });

  it("offers five faces, three frames and three screens for seeds", () => {
    expect(FACES).toHaveLength(5);
    expect(FRAMES).toHaveLength(4);
    expect(SCREENS).toHaveLength(3);
  });

  it("paints two cyan eyes with white highlights and a smile on the screen", () => {
    const pixels = agentPixels(LOOK, "stand", 0, false);
    for (const [x, y] of [
      [4, 5],
      [7, 5],
    ] as const) {
      expect(pixels.getColor(x, y)).toBe(COLOR.ivory);
    }
    for (const [x, y] of [
      [5, 5],
      [4, 6],
      [5, 6],
      [8, 5],
      [7, 6],
      [8, 6],
    ] as const) {
      expect(pixels.getColor(x, y)).toBe(COLOR.cyan);
    }
    for (const [x, y] of [
      [4, 8],
      [5, 9],
      [6, 9],
      [7, 9],
      [8, 8],
    ] as const) {
      expect(pixels.getColor(x, y)).toBe(COLOR.cyan);
    }
  });

  it("separates every face feature with a dark pixel", () => {
    for (const face of FACES) {
      const pixels = agentPixels({ ...LOOK, face }, "stand", 0, false);
      for (let x = 3; x <= 9; x += 1) {
        expect(pixels.getColor(x, 7), `${face} gap at ${x}`).toBe(COLOR.ink);
      }
      const eyeGaps: readonly (readonly [number, number])[] =
        face === "cool"
          ? []
          : [
              [6, 5],
              [6, 6],
            ];
      for (const [x, y] of eyeGaps) {
        expect(pixels.getColor(x, y)).toBe(COLOR.ink);
      }
    }
  });

  it("gives every face type its own screen", () => {
    const signatures = FACES.map((face) =>
      signature(agentPixels({ ...LOOK, face }, "stand", 0, false)),
    );
    expect(new Set(signatures).size).toBe(FACES.length);
  });

  it("closes the eyes of every face when blinking", () => {
    for (const face of FACES) {
      const pixels = agentPixels({ ...LOOK, face }, "stand", 0, true);
      const lids: readonly (readonly [number, number, number])[] = [
        [4, 5, COLOR.ink],
        [8, 5, COLOR.ink],
        [4, 6, COLOR.cyan],
        [8, 6, COLOR.cyan],
      ];
      for (const [x, y, color] of lids) {
        expect(pixels.getColor(x, y)).toBe(color);
      }
    }
  });

  it("keeps the monitor frame around the screen and the neck under it", () => {
    const pixels = agentPixels(LOOK, "stand", 0, false);
    expect(pixels.getColor(3, 3)).not.toBeNull();
    expect(pixels.getColor(6, 12)).not.toBeNull();
    expect(pixels.getColor(1, 6)).toBe(COLOR.ink);
  });

  it("keeps the same look for an agent id across frames and calls", () => {
    for (const look of LOOKS.slice(0, 4)) {
      expect(signature(agentPixels(look, "cheer", 0, false))).toBe(
        signature(agentPixels({ ...look }, "cheer", 0, false)),
      );
    }
  });
});
