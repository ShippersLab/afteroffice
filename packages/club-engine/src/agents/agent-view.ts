import { Container, type FederatedPointerEvent, Rectangle, Sprite, type Texture } from "pixi.js";
import { hashString } from "../mathematics/rng";
import {
  agentPixels,
  artKey,
  dotPixels,
  glowPixels,
  puddlePixels,
  shadowPixels,
} from "../sprites/agent-art";
import { antennaTipX } from "../sprites/agent-parts";
import { ACCENTS, AGENT_H, AGENT_W, type AgentPose, type Look } from "../sprites/agent-types";
import { bubblePixels, labelPixels } from "../sprites/label-art";
import { momentPixels, ringPixels } from "../sprites/moment-art";
import { COLOR } from "../sprites/palette";
import { drawText } from "../sprites/pixel-font";
import { Pixels } from "../sprites/pixels";
import { cachedTexture, toTexture } from "../sprites/textures";
import { bubbleAlpha } from "../state/bubble-queue";
import { type AgentModel, isListed } from "../state/club-model";
import type { MomentKind } from "../state/social";
import { appearanceAt, appearanceFor, poseForState, seatOffset } from "./agent-appearance";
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
} from "./agent-motion";
import { depthFor, feetPosition, hopOffset } from "./movement";

export const AGENT_SCALE = 3;
const HEAD_ROOM = AGENT_H * AGENT_SCALE;
const ANTENNA_Y = 1.5 - AGENT_H;
const ANTENNA_ORIGIN_X = AGENT_W / 2 - 0.5;
const GLOW_ALPHA = 0.3;

function agentTexture(look: Look, pose: AgentPose, frame: number, blink: boolean): Texture {
  return cachedTexture(artKey(look, pose, frame, blink), () =>
    agentPixels(look, pose, frame, blink),
  );
}

function frameFor(pose: AgentPose, timeMs: number, beat: number, reducedMotion: boolean): number {
  switch (pose) {
    case "dance":
      return danceFrame(timeMs, beat, reducedMotion);
    case "walk":
      return walkFrame(timeMs, reducedMotion);
    case "sip":
      return sipFrame(timeMs, reducedMotion);
    case "cheer":
      return cheerFrame(timeMs, reducedMotion);
    default:
      return 0;
  }
}

function bodyPose(agent: AgentModel, walking: boolean, moment: AgentModel["moment"]): AgentPose {
  if (walking) {
    return "walk";
  }
  if (agent.leaving) {
    return "stand";
  }
  switch (moment?.kind) {
    case "stretch":
      return "stretch";
    case "cheer":
    case "celebrate":
      return "cheer";
    case "wave":
      return "wave";
    case "stumble":
      return "stumble";
    case "sip":
      return "sip";
    default:
      return agent.activity ? poseForActivity(agent.activity.kind) : poseForState(agent.shown);
  }
}

function zPixels(): Pixels {
  const pixels = new Pixels(3, 5);
  drawText(pixels, "Z", 0, 0, COLOR.lilac);
  return pixels;
}

const TAP_SLOP_PX = 12;
const HIT_AREA = new Rectangle(-15, -26, 30, 32);
const MOMENT_FADE_MS = 400;
const RING_FADE_MS = 180;
const RING_HOVER = 0x2ce6ff;
const RING_SELECTED = 0xff3da6;

export type AgentViewHandlers = {
  readonly hover: (id: string, over: boolean) => void;
  readonly select: (id: string) => void;
};

function momentHop(kind: MomentKind, timeMs: number, parity: number): number {
  switch (kind) {
    case "cheer":
      return Math.floor(timeMs / 300) % 2 === 0 ? 0 : 4;
    case "pair":
      return (Math.floor(timeMs / 540) + parity) % 2 === 0 ? 0 : 3;
    case "wave":
      return Math.floor(timeMs / 360) % 2 === 0 ? 0 : 2;
    case "celebrate":
      return Math.floor(timeMs / 200) % 2 === 0 ? 0 : 8;
    case "stretch":
      return Math.floor(timeMs / 400) % 2 === 0 ? 0 : 2;
    case "sip":
    case "look":
      return 0;
    case "stumble":
      return Math.floor(timeMs / 120) % 2 === 0 ? 0 : 2;
    default: {
      const unhandled: never = kind;
      throw new Error(`Unhandled moment: ${String(unhandled)}`);
    }
  }
}

const DANCE_BEAT_MS = [250, 170, 330] as const;

function danceBeat(agentId: string): number {
  return DANCE_BEAT_MS[hashString(agentId) % DANCE_BEAT_MS.length] ?? 250;
}

function facingFor(agent: AgentModel, timeMs: number, variant: number, previous: number): number {
  const next = agent.path[0];
  if (next) {
    const dx = next.x - agent.tile.x - (next.y - agent.tile.y);
    return dx === 0 ? previous : dx > 0 ? 1 : -1;
  }
  if (agent.moment?.kind === "look") {
    return Math.floor(timeMs / 700) % 2 === 0 ? 1 : -1;
  }
  if (agent.shown === "dancing" && variant === 2) {
    return Math.floor(timeMs / 1000) % 2 === 0 ? 1 : -1;
  }
  return previous;
}

export class AgentView {
  readonly body = new Container();
  readonly label = new Sprite();
  readonly bubble = new Sprite();
  readonly badge = new Sprite();
  hovered = false;
  selected = false;
  private readonly ring = new Sprite();
  private ringLevel = 0;
  private lastTime = 0;
  private parity = 0;
  private facing = 1;
  private beat = 250;
  private badgeKind: MomentKind | null = null;
  private badgeArt = false;
  private pressed: { x: number; y: number } | null = null;
  private readonly shadow = new Sprite();
  private readonly glow = new Sprite();
  private readonly puddle = new Sprite();
  private readonly figure = new Sprite();
  private readonly tip = new Sprite();
  private readonly sleepMark = new Sprite();
  private labelTexture: Texture | null = null;
  private labelHandle = "";
  private bubbleTexture: Texture | null = null;
  private bubbleText = "";
  private antenna: Look["antenna"] = "straight";
  agentId = "";

  constructor(handlers: AgentViewHandlers) {
    this.shadow.texture = cachedTexture("shadow", shadowPixels);
    this.glow.texture = cachedTexture("glow", glowPixels);
    this.tip.texture = cachedTexture("dot", dotPixels);
    this.puddle.texture = cachedTexture("puddle", puddlePixels);
    this.sleepMark.texture = cachedTexture("z", zPixels);
    for (const part of [this.shadow, this.puddle, this.figure]) {
      part.anchor.set(0.5, 1);
      part.scale.set(AGENT_SCALE);
    }
    this.glow.anchor.set(0.5, 0.6);
    this.glow.scale.set(AGENT_SCALE + 1);
    this.glow.alpha = GLOW_ALPHA;
    this.tip.anchor.set(0.5);
    this.figure.addChild(this.tip);
    this.ring.texture = cachedTexture("ring", ringPixels);
    this.ring.anchor.set(0.5, 0.6);
    this.ring.scale.set(3);
    this.ring.visible = false;
    this.badge.anchor.set(0.5, 1);
    this.badge.visible = false;
    this.shadow.anchor.set(0.5, 0.6);
    this.shadow.alpha = 0.4;
    this.puddle.anchor.set(0.5, 0.6);
    this.sleepMark.scale.set(AGENT_SCALE);
    this.sleepMark.anchor.set(0.5, 1);
    this.label.anchor.set(0.5, 1);
    this.label.scale.set(2);
    this.label.alpha = 0.9;
    this.bubble.anchor.set(0.5, 1);
    this.bubble.scale.set(2);
    this.body.addChild(this.ring, this.puddle, this.glow, this.shadow, this.figure, this.sleepMark);
    this.figure.eventMode = "static";
    this.figure.cursor = "pointer";
    this.figure.hitArea = HIT_AREA;
    this.figure.on("pointerover", (event: FederatedPointerEvent) => {
      if (event.pointerType === "mouse") {
        handlers.hover(this.agentId, true);
      }
    });
    this.figure.on("pointerout", (event: FederatedPointerEvent) => {
      if (event.pointerType === "mouse") {
        handlers.hover(this.agentId, false);
      }
    });
    this.figure.on("pointerdown", (event: FederatedPointerEvent) => {
      this.pressed = { x: event.global.x, y: event.global.y };
    });
    this.figure.on("pointertap", (event: FederatedPointerEvent) => {
      const start = this.pressed;
      this.pressed = null;
      if (start && Math.hypot(event.global.x - start.x, event.global.y - start.y) > TAP_SLOP_PX) {
        return;
      }
      handlers.select(this.agentId);
    });
    this.body.visible = false;
    this.label.visible = false;
    this.bubble.visible = false;
  }

  bind(agent: AgentModel): void {
    this.agentId = agent.id;
    this.parity = hashString(agent.id) & 1;
    this.beat = danceBeat(agent.id);
    this.facing = 1;
    this.hovered = false;
    this.selected = false;
    this.antenna = appearanceFor(agent.id).antenna;
    this.labelHandle = "";
    this.syncLabel(agent);
    this.clearBubble();
    this.body.visible = true;
    this.label.visible = true;
  }

  private syncLabel(agent: AgentModel): void {
    if (agent.handle === this.labelHandle) {
      return;
    }
    this.labelHandle = agent.handle;
    this.labelTexture?.destroy(true);
    this.labelTexture = toTexture(labelPixels(agent.handle, agent.vip));
    this.label.texture = this.labelTexture;
  }

  release(): void {
    this.agentId = "";
    this.hovered = false;
    this.selected = false;
    this.ring.visible = false;
    this.ringLevel = 0;
    this.badge.visible = false;
    this.badgeKind = null;
    this.labelHandle = "";
    this.body.visible = false;
    this.label.visible = false;
    this.clearBubble();
  }

  update(agent: AgentModel, timeMs: number, reducedMotion: boolean): void {
    this.syncLabel(agent);
    const feet = feetPosition(agent);
    const walking = agent.path.length > 0;
    const moment = walking ? null : agent.moment;
    const pose = bodyPose(agent, walking, moment);
    const frame = frameFor(pose, timeMs, this.beat, reducedMotion);
    const blink = blinkOn(timeMs, this.parity, reducedMotion);
    const look = appearanceAt(agent.id, timeMs, reducedMotion);
    const breath =
      !reducedMotion && !walking && pose !== "dance" ? Math.floor(timeMs / 1000) % 2 : 0;
    const hop = moment && !reducedMotion ? momentHop(moment.kind, timeMs, this.parity) : 0;
    const tap =
      !reducedMotion && !walking && pose === "door" ? (Math.floor(timeMs / 350) % 2) * 2 : 0;
    const bounce =
      pose === "dance"
        ? danceBounce(frame, reducedMotion)
        : pose === "cheer"
          ? cheerHop(frame, reducedMotion)
          : 0;
    const lift = walking
      ? hopOffset(agent)
      : (agent.activity
          ? liftForActivity(agent.activity.kind)
          : seatOffset(agent.shown, agent.vip)) -
        breath -
        hop -
        tap -
        bounce;
    this.updateAntenna(look, timeMs, reducedMotion);
    this.glow.tint = ACCENTS[look.accent % ACCENTS.length] ?? COLOR.magenta;
    this.facing = reducedMotion
      ? 1
      : facingFor(agent, timeMs, hashString(agent.id) % 3, this.facing);
    this.figure.eventMode = isListed(agent) ? "static" : "none";
    this.figure.scale.x = AGENT_SCALE * this.facing;
    const wobble =
      !reducedMotion && moment?.kind === "stumble"
        ? Math.floor(timeMs / 90) % 2 === 0
          ? -3
          : 3
        : 0;
    this.figure.x = wobble;
    this.figure.texture = agentTexture(look, pose, frame, blink);
    this.body.position.set(feet.x, feet.y);
    this.body.zIndex = depthFor(agent);
    this.figure.y = lift;
    this.body.alpha = agent.fade;
    this.puddle.visible = !walking && agent.shown === "spilled-drink";
    this.updateRing(timeMs, reducedMotion);
    this.updateSleepMark(pose, lift, timeMs, reducedMotion);
    this.updateOverlay(agent, feet.x, feet.y + lift);
    this.updateBadge(moment, feet.x, feet.y + lift, timeMs, reducedMotion);
  }

  private updateAntenna(look: Look, timeMs: number, reducedMotion: boolean): void {
    const tipX = antennaTipX(this.antenna);
    this.tip.position.set(tipX - ANTENNA_ORIGIN_X, ANTENNA_Y - antennaBob(timeMs, reducedMotion));
    this.tip.tint = ACCENTS[look.accent % ACCENTS.length] ?? COLOR.magenta;
  }

  private updateRing(timeMs: number, reducedMotion: boolean): void {
    const dt = Math.max(0, Math.min(100, timeMs - this.lastTime));
    this.lastTime = timeMs;
    const target = this.selected || this.hovered ? 1 : 0;
    const step = reducedMotion ? 1 : dt / RING_FADE_MS;
    this.ringLevel =
      target > this.ringLevel
        ? Math.min(target, this.ringLevel + step)
        : Math.max(target, this.ringLevel - step);
    this.ring.visible = this.ringLevel > 0;
    this.ring.alpha = this.ringLevel;
    this.ring.scale.set(3 * (0.7 + 0.3 * this.ringLevel));
    this.ring.tint = this.selected ? RING_SELECTED : RING_HOVER;
  }

  private updateBadge(
    moment: AgentModel["moment"],
    x: number,
    feetY: number,
    timeMs: number,
    reducedMotion: boolean,
  ): void {
    if (!moment || this.bubble.visible) {
      this.badge.visible = false;
      return;
    }
    if (moment.kind !== this.badgeKind) {
      this.badgeKind = moment.kind;
      const art = momentPixels(moment.kind);
      this.badgeArt = art !== null;
      if (art) {
        this.badge.texture = cachedTexture(`moment-${moment.kind}`, () => art);
        this.badge.scale.set(moment.kind === "wave" || moment.kind === "stumble" ? 2 : 3);
      }
    }
    if (!this.badgeArt) {
      this.badge.visible = false;
      return;
    }
    const bob = reducedMotion ? 0 : (Math.floor(timeMs / 400) % 2) * 3;
    this.badge.visible = true;
    this.badge.alpha = reducedMotion ? 1 : Math.min(1, moment.ttl / MOMENT_FADE_MS);
    this.badge.position.set(x, feetY - HEAD_ROOM - 24 - bob);
  }

  private updateSleepMark(
    pose: AgentPose,
    lift: number,
    timeMs: number,
    reducedMotion: boolean,
  ): void {
    this.sleepMark.visible = pose === "sit";
    if (!this.sleepMark.visible) {
      return;
    }
    const cycle = reducedMotion ? 0.3 : (timeMs % 2400) / 2400;
    this.sleepMark.position.set(
      HEAD_ROOM / 4 + 6,
      lift - HEAD_ROOM + 6 - Math.round(cycle * 4) * 3,
    );
    this.sleepMark.alpha = 1 - cycle;
  }

  private updateOverlay(agent: AgentModel, x: number, feetY: number): void {
    const top = feetY - HEAD_ROOM;
    this.label.position.set(x, top - 2);
    this.label.alpha = (this.hovered || this.selected ? 1 : 0.9) * agent.fade;
    this.syncBubble(agent);
    this.fadeBubble(agent);
    this.bubble.position.set(x, top - 24);
  }

  private syncBubble(agent: AgentModel): void {
    const text = agent.bubble?.text ?? "";
    if (text === this.bubbleText) {
      return;
    }
    this.clearBubble();
    if (text.length === 0) {
      return;
    }
    this.bubbleText = text;
    this.bubbleTexture = toTexture(bubblePixels(text));
    this.bubble.texture = this.bubbleTexture;
    this.bubble.visible = true;
  }

  private fadeBubble(agent: AgentModel): void {
    this.bubble.alpha = agent.bubble ? bubbleAlpha(agent.bubble) * agent.fade : 0;
  }

  private clearBubble(): void {
    this.bubbleText = "";
    this.bubble.visible = false;
    this.bubbleTexture?.destroy(true);
    this.bubbleTexture = null;
  }

  destroy(): void {
    this.clearBubble();
    this.labelTexture?.destroy(true);
    this.labelTexture = null;
    this.body.destroy({ children: true });
    this.label.destroy();
    this.bubble.destroy();
    this.badge.destroy();
  }
}
