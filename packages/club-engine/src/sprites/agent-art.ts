import { accessoryCells, antennaCells, headCells, torsoCells } from "./agent-parts";
import { poseCells } from "./agent-poses";
import { compileFigure } from "./agent-shading";
import { ACCENTS, type AgentPose, type Look } from "./agent-types";
import { COLOR } from "./palette";
import { Pixels } from "./pixels";

export function lookKey(look: Look): string {
  return `${look.body}.${look.head}.${look.antenna}.${look.accent}.${look.accessory}`;
}

export function artKey(look: Look, pose: AgentPose, frame: number, blink: boolean): string {
  return `${lookKey(look)}.${pose}.${frame}.${blink ? 1 : 0}`;
}

export function agentPixels(look: Look, pose: AgentPose, frame: number, blink: boolean): Pixels {
  const closed = blink || pose === "sit";
  const accessory = pose === "dj" ? "headphones" : look.accessory;
  const cells = [
    ...headCells(look.head, closed),
    ...antennaCells(look.antenna),
    ...torsoCells(),
    ...poseCells(pose, frame, look.body),
    ...accessoryCells(accessory),
  ];
  return compileFigure(cells, ACCENTS[look.accent % ACCENTS.length] ?? COLOR.magenta);
}

function ellipsePixels(color: number): Pixels {
  const pixels = new Pixels(13, 5);
  for (let y = 0; y < 5; y += 1) {
    for (let x = 0; x < 13; x += 1) {
      const dx = (x - 6) / 6.5;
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
