import type { ClubLayout } from "../layouts/types";
import { sameTile, type Tile, tileKey } from "../mathematics/iso";
import type { PathRules } from "../mathematics/pathing";
import type { Rng } from "../mathematics/rng";
import { activitySpots } from "./activity-spots";
import type { AgentModel, ClubModel } from "./club-model";
import { isVipTile } from "./layout";
import { rulesFor } from "./path-rules";
import { chooseTile, roamRules, takenTiles, walkTo, walkToZone } from "./routing";
import { canWander } from "./zones";

export type ActivityKind = "pool" | "seat" | "vip-seat" | "drink" | "toast" | "dance";

export type Activity = {
  readonly kind: ActivityKind;
  readonly tile: Tile;
  ttl: number;
};

export const WANDER_MIN_MS = 3000;
export const WANDER_MAX_MS = 8000;
export const TOAST_MS = 2400;
export const ROAM_MIN_MS = 120_000;
export const ROAM_MAX_MS = 300_000;
const POOL_ODDS = 0.25;

type TimedKind = Exclude<ActivityKind, "toast">;

type Roam = { until: number | null; span: number };

const roams = new WeakMap<AgentModel, Roam>();

const ROAM_SPOTS = ["dance", "drink", "pool", "seat"] as const;
type RoamSpot = (typeof ROAM_SPOTS)[number];
const ROAM_CHOICES: readonly (RoamSpot | "door")[] = [...ROAM_SPOTS, "door"];

const DURATION_MS: Readonly<Record<TimedKind, readonly [number, number]>> = {
  pool: [30_000, 90_000],
  seat: [40_000, 120_000],
  "vip-seat": [60_000, 180_000],
  drink: [20_000, 60_000],
  dance: [30_000, 90_000],
};

function freeTile(tiles: readonly Tile[], taken: ReadonlySet<string>, rng: Rng): Tile | undefined {
  return rng.pick(tiles.filter((tile) => !taken.has(tileKey(tile))));
}

function timed(kind: TimedKind, tile: Tile, rng: Rng): Activity {
  const [min, max] = DURATION_MS[kind];
  return { kind, tile, ttl: rng.range(min, max) };
}

function plannedFor(kind: TimedKind, tile: Tile | undefined, rng: Rng): Activity | null {
  return tile ? timed(kind, tile, rng) : null;
}

export function planActivity(
  layout: ClubLayout,
  agent: AgentModel,
  taken: ReadonlySet<string>,
): Activity | null {
  const { rng } = agent;
  switch (agent.zone) {
    case "vip": {
      const tile =
        freeTile(activitySpots(layout).vipSeats, taken, rng) ??
        freeTile(layout.zoneTiles.vip, taken, rng);
      return plannedFor("vip-seat", tile, rng);
    }
    case "sofa":
      return plannedFor("seat", freeTile(layout.zoneTiles.sofa, taken, rng), rng);
    case "bar":
      return plannedFor("drink", freeTile(layout.zoneTiles.bar, taken, rng), rng);
    case "dance": {
      if (agent.vip || rng.next() >= POOL_ODDS) {
        return null;
      }
      return plannedFor("pool", freeTile(activitySpots(layout).pool, taken, rng), rng);
    }
    default:
      return null;
  }
}

function isRoaming(model: ClubModel, agent: AgentModel): boolean {
  const roam = roams.get(agent);
  if (!roam) {
    return false;
  }
  if (roam.until === null && !isVipTile(model.layout, agent.tile)) {
    roam.until = model.time + roam.span;
  }
  if (roam.until === null || model.time < roam.until) {
    return true;
  }
  roams.delete(agent);
  return false;
}

function roamEnded(model: ClubModel, agent: AgentModel): boolean {
  return roams.has(agent) && !isRoaming(model, agent);
}

function movementRules(model: ClubModel, agent: AgentModel): PathRules {
  return isRoaming(model, agent) ? roamRules(model.layout) : rulesFor(model.layout, agent.vip);
}

function beginActivity(model: ClubModel, agent: AgentModel, activity: Activity): boolean {
  agent.activity = activity;
  if (walkTo(model, agent, activity.tile, movementRules(model, agent))) {
    return true;
  }
  agent.activity = null;
  return false;
}

function roamSpots(layout: ClubLayout, spot: RoamSpot): readonly Tile[] {
  switch (spot) {
    case "dance":
      return layout.zoneTiles.dance;
    case "drink":
      return layout.zoneTiles.bar;
    case "pool":
      return activitySpots(layout).pool;
    case "seat":
      return layout.zoneTiles.sofa;
  }
}

function roamTo(model: ClubModel, agent: AgentModel): void {
  const { layout } = model;
  const { rng } = agent;
  const taken = takenTiles(model, agent.id);
  const choice = rng.pick(ROAM_CHOICES) ?? "dance";
  if (choice === "door") {
    const tile = freeTile(layout.zoneTiles.door, taken, rng);
    if (tile) {
      walkTo(model, agent, tile, roamRules(layout));
    }
    return;
  }
  const activity = plannedFor(choice, freeTile(roamSpots(layout, choice), taken, rng), rng);
  if (activity) {
    beginActivity(model, agent, activity);
  }
}

function getUp(model: ClubModel, agent: AgentModel, from: Tile): void {
  const target = chooseTile(model, agent, agent.zone, from);
  if (target) {
    walkTo(model, agent, target);
  }
}

function afterActivity(model: ClubModel, agent: AgentModel, finished: Activity): void {
  if (finished.kind === "drink") {
    agent.activity = { kind: "toast", tile: finished.tile, ttl: TOAST_MS };
    return;
  }
  if (finished.kind === "toast") {
    const dance = freeTile(model.layout.zoneTiles.dance, takenTiles(model, agent.id), agent.rng);
    if (dance && beginActivity(model, agent, timed("dance", dance, agent.rng))) {
      return;
    }
  }
  if (finished.kind === "vip-seat") {
    roams.set(agent, { until: null, span: agent.rng.range(ROAM_MIN_MS, ROAM_MAX_MS) });
  }
  if (isRoaming(model, agent)) {
    roamTo(model, agent);
    return;
  }
  getUp(model, agent, finished.tile);
}

function nextMove(model: ClubModel, agent: AgentModel): void {
  if (isRoaming(model, agent)) {
    roamTo(model, agent);
    return;
  }
  const planned = planActivity(model.layout, agent, takenTiles(model, agent.id));
  if (planned && beginActivity(model, agent, planned)) {
    return;
  }
  if (canWander(model.layout, agent.zone)) {
    walkToZone(model, agent, agent.zone);
  }
}

function finish(model: ClubModel, agent: AgentModel): void {
  const finished = agent.activity;
  if (!finished) {
    return;
  }
  agent.activity = null;
  afterActivity(model, agent, finished);
}

export function tickActivity(model: ClubModel, agent: AgentModel, dt: number): void {
  if (roamEnded(model, agent)) {
    agent.activity = null;
    nextMove(model, agent);
    return;
  }
  if (agent.activity) {
    if (sameTile(agent.activity.tile, agent.tile)) {
      agent.activity.ttl -= dt;
      if (agent.activity.ttl <= 0) {
        finish(model, agent);
      }
    }
    return;
  }
  agent.wanderIn -= dt;
  if (agent.wanderIn > 0) {
    return;
  }
  agent.wanderIn = agent.rng.range(WANDER_MIN_MS, WANDER_MAX_MS);
  if (agent.moment) {
    return;
  }
  nextMove(model, agent);
}
