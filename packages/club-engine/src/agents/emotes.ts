import type { Rng } from "../mathematics/rng";
import type { EmoteKind } from "../sprites/moment-art";
import type { AgentModel } from "../state/club-model";

export const MAX_EMOTES = 48;
export const EMOTE_MS = 1400;
const RISE_PX_PER_MS = 0.04;

export type Emote = {
  kind: EmoteKind;
  x: number;
  y: number;
  vx: number;
  age: number;
  active: boolean;
};

export type EmoteWish = { readonly kind: EmoteKind; readonly gap: number; readonly burst: number };

export function emoteWish(agent: AgentModel, rng: Rng): EmoteWish | null {
  if (agent.leaving || agent.path.length > 0) {
    return null;
  }
  switch (agent.moment?.kind) {
    case "pair":
      return { kind: "heart", gap: 700, burst: 1 };
    case "cheer":
      return { kind: rng.next() < 0.5 ? "confetti-magenta" : "confetti-cyan", gap: 260, burst: 2 };
    case "celebrate":
      return { kind: rng.next() < 0.5 ? "confetti-magenta" : "confetti-cyan", gap: 160, burst: 3 };
    case "wave":
    case "stumble":
    case "sip":
    case "look":
    case "stretch":
      return null;
    case undefined:
      break;
  }
  if (agent.shown === "dancing") {
    return { kind: "note", gap: rng.range(2200, 4200), burst: 1 };
  }
  if (agent.vip && agent.shown === "at-the-bar") {
    return { kind: "spark", gap: rng.range(3500, 6000), burst: 1 };
  }
  return null;
}

export class EmotePool {
  readonly items: Emote[] = Array.from({ length: MAX_EMOTES }, () => ({
    kind: "heart" as EmoteKind,
    x: 0,
    y: 0,
    vx: 0,
    age: 0,
    active: false,
  }));

  spawn(kind: EmoteKind, x: number, y: number, rng: Rng): boolean {
    const slot = this.items.find((item) => !item.active);
    if (!slot) {
      return false;
    }
    slot.kind = kind;
    slot.x = x;
    slot.y = y;
    slot.vx = rng.range(-0.02, 0.02);
    slot.age = 0;
    slot.active = true;
    return true;
  }

  step(dt: number): void {
    for (const item of this.items) {
      if (!item.active) {
        continue;
      }
      item.age += dt;
      item.x += item.vx * dt;
      item.y -= RISE_PX_PER_MS * dt;
      if (item.age >= EMOTE_MS) {
        item.active = false;
      }
    }
  }

  get activeCount(): number {
    return this.items.filter((item) => item.active).length;
  }
}
