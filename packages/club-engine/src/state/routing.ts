import type { ClubLayout } from "../layouts/types";
import { type Tile, tileKey } from "../mathematics/iso";
import { findPath, type PathRules } from "../mathematics/pathing";
import type { AgentModel, ClubModel } from "./club-model";
import { isVipTile } from "./layout";
import { rulesFor } from "./path-rules";
import { pickTile, type ZoneId } from "./zones";

export function roamRules(layout: ClubLayout): PathRules {
  const base = rulesFor(layout, true);
  return {
    walkable: base.walkable,
    canStep: (from, to) =>
      base.canStep(from, to) && (isVipTile(layout, from) || !isVipTile(layout, to)),
  };
}

export function takenTiles(model: ClubModel, exceptId: string): Set<string> {
  const taken = new Set<string>();
  for (const agent of model.agents.values()) {
    if (agent.id === exceptId) {
      continue;
    }
    taken.add(tileKey(agent.tile));
    for (const step of agent.path) {
      taken.add(tileKey(step));
    }
    if (agent.activity) {
      taken.add(tileKey(agent.activity.tile));
    }
  }
  return taken;
}

export function chooseTile(
  model: ClubModel,
  agent: AgentModel,
  zone: ZoneId,
  avoid: Tile | null = null,
): Tile | null {
  const taken = takenTiles(model, agent.id);
  if (avoid) {
    taken.add(tileKey(avoid));
  }
  const tile = pickTile(model.layout, zone, taken, agent.rng);
  if (!tile) {
    return null;
  }
  const inOwnZone = model.layout.zoneTiles[zone].some(
    (candidate) => candidate.x === tile.x && candidate.y === tile.y,
  );
  agent.shown = inOwnZone ? agent.state : "dancing";
  return tile;
}

export function walkTo(
  model: ClubModel,
  agent: AgentModel,
  target: Tile,
  rules: PathRules = rulesFor(model.layout, agent.vip),
): boolean {
  const start = agent.path[0] ?? agent.tile;
  const taken = takenTiles(model, agent.id);
  const route = findPath(start, target, {
    walkable: (tile) => rules.walkable(tile) && !taken.has(tileKey(tile)),
    canStep: rules.canStep,
  });
  if (!route) {
    return false;
  }
  const midStep = agent.path.length > 0;
  agent.path = midStep ? [start, ...route] : route;
  if (!midStep) {
    agent.progress = 0;
  }
  return true;
}

export function walkToZone(model: ClubModel, agent: AgentModel, zone: ZoneId): void {
  const tile = chooseTile(model, agent, zone);
  if (tile) {
    walkTo(model, agent, tile);
  }
}
