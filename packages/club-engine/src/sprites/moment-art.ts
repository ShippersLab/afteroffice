import type { MomentKind } from "../state/social";
import { bubblePixels } from "./label-art";
import { COLOR } from "./palette";
import { Pixels } from "./pixels";

const HEART: readonly string[] = [".oo.oo.", "oRRoRRo", "oRRRRRo", ".oRRRo.", "..oRo..", "...o..."];

const STAR: readonly string[] = [
  "...o...",
  "..oYo..",
  "ooYYYoo",
  "oYYYYYo",
  ".oYYYo.",
  ".oYoYo.",
  "..o.o..",
];

const NOTE: readonly string[] = ["..oo", "..oNo", "..o.o", "ooo.o", "oNNoo", ".oo.."];

const SPARK: readonly string[] = ["..o..", ".oYo.", "oYYYo", ".oYo.", "..o.."];

const CONFETTI: readonly string[] = ["oo", "CC"];

export type EmoteKind = "heart" | "note" | "spark" | "confetti-magenta" | "confetti-cyan";

export function emotePixels(kind: EmoteKind): Pixels {
  switch (kind) {
    case "heart":
      return Pixels.fromGrid(HEART, { o: COLOR.ink, R: COLOR.magenta });
    case "note":
      return Pixels.fromGrid(NOTE, { o: COLOR.ink, N: COLOR.cyan });
    case "spark":
      return Pixels.fromGrid(SPARK, { o: COLOR.ink, Y: COLOR.strobe });
    case "confetti-magenta":
      return Pixels.fromGrid(CONFETTI, { o: COLOR.magenta, C: COLOR.magenta });
    case "confetti-cyan":
      return Pixels.fromGrid(CONFETTI, { o: COLOR.cyan, C: COLOR.cyan });
    default: {
      const unhandled: never = kind;
      throw new Error(`Unhandled emote: ${String(unhandled)}`);
    }
  }
}

export function momentPixels(kind: MomentKind): Pixels | null {
  switch (kind) {
    case "pair":
      return Pixels.fromGrid(HEART, { o: COLOR.ink, R: COLOR.magenta });
    case "cheer":
      return Pixels.fromGrid(STAR, { o: COLOR.ink, Y: COLOR.amber });
    case "wave":
      return bubblePixels("HI");
    case "celebrate":
      return Pixels.fromGrid(STAR, { o: COLOR.ink, Y: COLOR.cyan });
    case "stumble":
      return bubblePixels("OOPS");
    case "sip":
    case "look":
    case "stretch":
      return null;
    default: {
      const unhandled: never = kind;
      throw new Error(`Unhandled moment: ${String(unhandled)}`);
    }
  }
}

export function ringPixels(): Pixels {
  const width = 25;
  const height = 13;
  const pixels = new Pixels(width, height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const dx = (x + 0.5 - width / 2) / (width / 2);
      const dy = (y + 0.5 - height / 2) / (height / 2);
      const radius = dx * dx + dy * dy;
      if (radius <= 1 && radius >= 0.68) {
        pixels.set(x, y, COLOR.strobe);
      }
    }
  }
  return pixels;
}
