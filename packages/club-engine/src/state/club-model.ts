import type { AgentState, LiveMessage, PublicAgent } from "@afteroffice/core";
import { MAIN_LAYOUT } from "../layouts/catalog";
import type { ClubLayout } from "../layouts/types";
import { sameTile, type Tile, tileKey } from "../mathematics/iso";
import { findPath } from "../mathematics/pathing";
import { createRng, hashString, type Rng } from "../mathematics/rng";
import { type Bubble, enqueueBubble, tickBubbles } from "./bubble-queue";
import { rulesFor } from "./path-rules";
import { greetNewcomer, type Moment, type MomentKind, startMoment, tickSocial } from "./social";
import { canWander, pickTile, type ZoneId, zoneForState } from "./zones";

export const STEP_MS = 320;
export const FADE_MS = 600;
export const GESTURE_MIN_MS = 5000;
export const GESTURE_MAX_MS = 12000;
export const WANDER_MIN_MS = 3000;
export const WANDER_MAX_MS = 8000;

export type AgentModel = {
  readonly id: string;
  handle: string;
  readonly vip: boolean;
  readonly rng: Rng;
  state: AgentState;
  shown: AgentState;
  zone: ZoneId;
  tile: Tile;
  path: Tile[];
  progress: number;
  wanderIn: number;
  bubble: Bubble | null;
  bubbleQueue: string[];
  arrival: MomentKind | null;
  gestureIn: number;
  moment: Moment | null;
  calmUntil: number;
  leaving: boolean;
  fade: number;
};

export type ClubModel = {
  readonly layout: ClubLayout;
  readonly agents: Map<string, AgentModel>;
  time: number;
  socialIn: number;
  cheerSlot: number;
};

export function createModel(layout: ClubLayout = MAIN_LAYOUT): ClubModel {
  return { layout, agents: new Map(), time: 0, socialIn: 0, cheerSlot: -1 };
}

export function isListed(agent: AgentModel): boolean {
  return !agent.leaving;
}

export function takenTiles(model: ClubModel, exceptId: string): Set<string> {
  const taken = new Set<string>();
  for (const agent of model.agents.values()) {
    if (agent.id !== exceptId && isListed(agent)) {
      taken.add(tileKey(agent.path[agent.path.length - 1] ?? agent.tile));
    }
  }
  return taken;
}

function createAgent(source: PublicAgent, tile: Tile): AgentModel {
  const rng = createRng(hashString(source.id));
  return {
    id: source.id,
    handle: source.handle,
    vip: source.vip,
    rng,
    state: source.state,
    shown: source.state,
    zone: zoneForState(source.state, source.vip),
    tile,
    path: [],
    progress: 0,
    wanderIn: rng.range(WANDER_MIN_MS, WANDER_MAX_MS),
    bubble: null,
    bubbleQueue: [],
    arrival: null,
    gestureIn: rng.range(GESTURE_MIN_MS, GESTURE_MAX_MS),
    moment: null,
    calmUntil: 0,
    leaving: false,
    fade: 1,
  };
}

function chooseTile(model: ClubModel, agent: AgentModel, zone: ZoneId): Tile {
  const tile = pickTile(model.layout, zone, takenTiles(model, agent.id), agent.rng);
  const inOwnZone = model.layout.zoneTiles[zone].some((candidate) => sameTile(candidate, tile));
  agent.shown = inOwnZone ? agent.state : "dancing";
  return tile;
}

function walkTo(model: ClubModel, agent: AgentModel, target: Tile): void {
  const start = agent.path[0] ?? agent.tile;
  const route = findPath(start, target, rulesFor(model.layout, agent.vip));
  if (!route) {
    agent.tile = target;
    agent.path = [];
    agent.progress = 0;
    return;
  }
  const midStep = agent.path.length > 0;
  agent.path = midStep ? [start, ...route] : route;
  if (!midStep) {
    agent.progress = 0;
  }
}

function placeAgent(model: ClubModel, source: PublicAgent, atDoor: boolean): void {
  const zone = zoneForState(source.state, source.vip);
  const draft = createAgent(source, model.layout.door);
  model.agents.set(source.id, draft);
  const target = chooseTile(model, draft, zone);
  if (atDoor) {
    walkTo(model, draft, target);
  } else {
    draft.tile = target;
  }
}

export function applyMessage(model: ClubModel, message: LiveMessage): void {
  switch (message.type) {
    case "snapshot": {
      model.agents.clear();
      for (const source of message.agents) {
        placeAgent(model, source, false);
      }
      return;
    }
    case "agent-entered": {
      model.agents.delete(message.agent.id);
      placeAgent(model, message.agent, true);
      greetNewcomer(model, message.agent.id);
      return;
    }
    case "agent-changed": {
      const agent = model.agents.get(message.id);
      if (!agent) {
        return;
      }
      const previous = agent.state;
      agent.state = message.state;
      if (!isListed(agent)) {
        return;
      }
      agent.arrival = arrivalFor(previous, message.state);
      const zone = zoneForState(message.state, agent.vip);
      if (zone !== agent.zone) {
        agent.zone = zone;
        walkTo(model, agent, chooseTile(model, agent, zone));
      } else {
        agent.shown = message.state;
        settleArrival(agent);
      }
      return;
    }
    case "agent-left": {
      const agent = model.agents.get(message.id);
      if (agent && isListed(agent)) {
        agent.leaving = true;
        agent.bubbleQueue = [];
        walkTo(model, agent, model.layout.door);
      }
      return;
    }
    case "agent-renamed": {
      const agent = model.agents.get(message.id);
      if (agent) {
        agent.handle = message.handle;
      }
      return;
    }
    case "bubble": {
      const agent = model.agents.get(message.id);
      if (agent) {
        enqueueBubble(model, agent, message.text);
      }
      return;
    }
    case "online":
      return;
    default: {
      const unhandled: never = message;
      throw new Error(`Unhandled live message: ${JSON.stringify(unhandled)}`);
    }
  }
}

function arrivalFor(previous: AgentState, next: AgentState): MomentKind | null {
  if (previous === next) {
    return null;
  }
  if (next === "at-the-bar") {
    return "celebrate";
  }
  if (next === "spilled-drink") {
    return "stumble";
  }
  return null;
}

function settleArrival(agent: AgentModel): void {
  if (agent.arrival && agent.path.length === 0 && !agent.leaving) {
    startMoment(agent, agent.arrival);
    agent.arrival = null;
  }
}

function maybeGesture(agent: AgentModel, dt: number): void {
  agent.gestureIn -= dt;
  if (agent.gestureIn > 0) {
    return;
  }
  agent.gestureIn = agent.rng.range(GESTURE_MIN_MS, GESTURE_MAX_MS);
  if (
    agent.moment ||
    agent.leaving ||
    agent.path.length > 0 ||
    agent.shown === "asleep-on-the-sofa"
  ) {
    return;
  }
  startMoment(
    agent,
    agent.shown === "at-the-bar" ? "sip" : agent.rng.next() < 0.5 ? "look" : "stretch",
  );
}

function advance(agent: AgentModel, dt: number): void {
  agent.progress += dt / STEP_MS;
  while (agent.progress >= 1 && agent.path.length > 0) {
    const next = agent.path.shift();
    if (next) {
      agent.tile = next;
    }
    agent.progress -= 1;
  }
  if (agent.path.length === 0) {
    agent.progress = 0;
  }
}

function maybeWander(model: ClubModel, agent: AgentModel, dt: number): void {
  agent.wanderIn -= dt;
  if (agent.wanderIn > 0) {
    return;
  }
  agent.wanderIn = agent.rng.range(WANDER_MIN_MS, WANDER_MAX_MS);
  if (
    agent.leaving ||
    agent.moment ||
    agent.path.length > 0 ||
    !canWander(model.layout, agent.zone)
  ) {
    return;
  }
  walkTo(model, agent, chooseTile(model, agent, agent.zone));
}

export function tickModel(model: ClubModel, dt: number): string[] {
  const removed: string[] = [];
  model.time += dt;
  tickSocial(model, dt);
  for (const agent of model.agents.values()) {
    if (agent.path.length > 0) {
      advance(agent, dt);
      settleArrival(agent);
    } else if (agent.leaving) {
      agent.fade -= dt / FADE_MS;
      if (agent.fade <= 0) {
        removed.push(agent.id);
      }
    } else {
      settleArrival(agent);
      maybeGesture(agent, dt);
      maybeWander(model, agent, dt);
    }
  }
  tickBubbles(model, dt);
  for (const id of removed) {
    model.agents.delete(id);
  }
  return removed;
}
