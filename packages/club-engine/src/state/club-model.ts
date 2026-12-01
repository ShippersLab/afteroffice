import type { AgentKind, AgentState, LiveMessage, PublicAgent } from "@afteroffice/core";
import { MAIN_LAYOUT } from "../layouts/catalog";
import type { ClubLayout } from "../layouts/types";
import type { Tile } from "../mathematics/iso";
import { createRng, hashString, type Rng } from "../mathematics/rng";
import { type Activity, tickActivity, WANDER_MAX_MS, WANDER_MIN_MS } from "./activities";
import { type Bubble, enqueueBubble, tickBubbles } from "./bubble-queue";
import { chooseTile, walkTo, walkToZone } from "./routing";
import { greetNewcomer, type Moment, type MomentKind, startMoment, tickSocial } from "./social";
import { type ZoneId, zoneForState } from "./zones";

export { takenTiles } from "./routing";

export const STEP_MS = 320;
export const FADE_MS = 600;
export const GESTURE_MIN_MS = 5000;
export const GESTURE_MAX_MS = 12000;

export type AgentModel = {
  readonly id: string;
  handle: string;
  vip: boolean;
  readonly kind: AgentKind;
  readonly rng: Rng;
  state: AgentState;
  shown: AgentState;
  zone: ZoneId;
  tile: Tile;
  path: Tile[];
  progress: number;
  wanderIn: number;
  activity: Activity | null;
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

function createAgent(source: PublicAgent, tile: Tile): AgentModel {
  const rng = createRng(hashString(source.id));
  return {
    id: source.id,
    handle: source.handle,
    vip: source.vip,
    kind: source.agent,
    rng,
    state: source.state,
    shown: source.state,
    zone: zoneForState(source.state, source.vip),
    tile,
    path: [],
    progress: 0,
    wanderIn: rng.range(WANDER_MIN_MS, WANDER_MAX_MS),
    activity: null,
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

function placeAgent(model: ClubModel, source: PublicAgent, atDoor: boolean): void {
  const zone = zoneForState(source.state, source.vip);
  const draft = createAgent(source, model.layout.door);
  model.agents.set(source.id, draft);
  const target = chooseTile(model, draft, zone);
  if (atDoor) {
    if (target) {
      walkTo(model, draft, target);
    }
  } else if (target) {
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
        agent.activity = null;
        walkToZone(model, agent, zone);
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
        agent.activity = null;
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
    case "agent-vip": {
      const agent = model.agents.get(message.id);
      if (agent) {
        agent.vip = true;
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
    agent.activity ||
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
      tickActivity(model, agent, dt);
    }
  }
  tickBubbles(model, dt);
  for (const id of removed) {
    model.agents.delete(id);
  }
  return removed;
}
