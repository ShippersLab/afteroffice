import { faceCells } from "./agent-faces";
import { accessoryCells, antennaCells, headCells, torsoCells } from "./agent-parts";
import { headTilt, poseCells } from "./agent-poses";
import { compileFigure, type FigureTones } from "./agent-shading";
import type { Cell } from "./agent-types";
import {
  ACCENTS,
  AGENT_W,
  type AgentPose,
  FRAME_COLORS,
  type Look,
  SCREEN_COLORS,
} from "./agent-types";
import { COLOR } from "./palette";
import { Pixels } from "./pixels";

export function lookKey(look: Look): string {
  return `${look.body}.${look.head}.${look.antenna}.${look.accent}.${look.accessory}.${look.face}.${look.frame}.${look.screen}`;
}

export function artKey(look: Look, pose: AgentPose, frame: number, blink: boolean): string {
  return `${lookKey(look)}.${pose}.${frame}.${blink ? 1 : 0}`;
}

function figureTones(look: Look): FigureTones {
  const accent = ACCENTS[look.accent % ACCENTS.length] ?? COLOR.magenta;
  return {
    body: accent,
    frame: FRAME_COLORS[look.frame],
    screen: SCREEN_COLORS[look.screen],
    accent,
  };
}

export function agentPixels(look: Look, pose: AgentPose, frame: number, blink: boolean): Pixels {
  const closed = blink || pose === "sit";
  const accessory = pose === "dj" ? "headphones" : look.accessory;
  const tilt = headTilt(pose, frame);
  const head = [
    ...headCells(look.head),
    ...faceCells(look.face, closed),
    ...antennaCells(look.antenna),
  ].map(([x, y, ch]): Cell => [x + tilt, y, ch]);
  const cells = [
    ...head,
    ...torsoCells(),
    ...poseCells(pose, frame, look.body),
    ...accessoryCells(accessory),
  ];
  return compileFigure(cells, figureTones(look));
}

function ellipsePixels(color: number): Pixels {
  const pixels = new Pixels(AGENT_W, 5);
  for (let y = 0; y < 5; y += 1) {
    for (let x = 0; x < AGENT_W; x += 1) {
      const dx = (x - (AGENT_W - 1) / 2) / (AGENT_W / 2);
      const dy = (y - 2) / 2.5;
      if (dx * dx + dy * dy <= 1) {
        pixels.set(x, y, color);
      }
    }
  }
  return pixels;
}

export function shadowPixels(): Pixels {
  return ellipsePixels(COLOR.ink);
}

export function puddlePixels(): Pixels {
  return ellipsePixels(COLOR.coral);
}

export function glowPixels(): Pixels {
  return ellipsePixels(0xffffff);
}

export function dotPixels(): Pixels {
  return Pixels.fromGrid(["o"], { o: 0xffffff });
}
