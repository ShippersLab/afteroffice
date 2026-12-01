import { type Tile, tileKey } from "../mathematics/iso";
import { findPath } from "../mathematics/pathing";
import type { AgentModel, ClubModel } from "./club-model";
import { rulesFor } from "./path-rules";
import { pickTile, type ZoneId } from "./zones";

export function reservedTile(agent: AgentModel): Tile {
  return agent.activity?.tile ?? agent.path[agent.path.length - 1] ?? agent.tile;
}

export function takenTiles(model: ClubModel, exceptId: string): Set<string> {
  const taken = new Set<string>();
  for (const agent of model.agents.values()) {
    if (agent.id !== exceptId && !agent.leaving) {
      taken.add(tileKey(reservedTile(agent)));
    }
  }
  return taken;
}

export function chooseTile(
  model: ClubModel,
  agent: AgentModel,
  zone: ZoneId,
  avoid: Tile | null = null,
): Tile {
  const taken = takenTiles(model, agent.id);
  if (avoid) {
    taken.add(tileKey(avoid));
  }
  const tile = pickTile(model.layout, zone, taken, agent.rng);
  const inOwnZone = model.layout.zoneTiles[zone].some(
    (candidate) => candidate.x === tile.x && candidate.y === tile.y,
  );
  agent.shown = inOwnZone ? agent.state : "dancing";
  return tile;
}

export function walkTo(model: ClubModel, agent: AgentModel, target: Tile): void {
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
