import type { ClubLayout } from "../layouts/types";
import { sameTile, type Tile, tileKey } from "../mathematics/iso";
import type { Rng } from "../mathematics/rng";
import { activitySpots } from "./activity-spots";
import type { AgentModel, ClubModel } from "./club-model";
import { chooseTile, takenTiles, walkTo, walkToZone } from "./routing";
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
const POOL_ODDS = 0.25;

type TimedKind = Exclude<ActivityKind, "toast">;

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

function beginActivity(model: ClubModel, agent: AgentModel, activity: Activity): boolean {
  agent.activity = activity;
  if (walkTo(model, agent, activity.tile)) {
    return true;
  }
  agent.activity = null;
  return false;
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
  getUp(model, agent, finished.tile);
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
  const planned = planActivity(model.layout, agent, takenTiles(model, agent.id));
  if (planned && beginActivity(model, agent, planned)) {
    return;
  }
  if (canWander(model.layout, agent.zone)) {
    walkToZone(model, agent, agent.zone);
  }
}
