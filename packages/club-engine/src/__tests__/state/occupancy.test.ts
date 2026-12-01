import { AGENT_STATES, type AgentState, type PublicAgent } from "@afteroffice/core";
import { describe, expect, it } from "vitest";
import { LAYOUT_LIST } from "../../layouts/catalog";
import type { ClubLayout } from "../../layouts/types";
import { sameTile, type Tile, tileKey } from "../../mathematics/iso";
import { createRng, type Rng } from "../../mathematics/rng";
import {
  type AgentModel,
  applyMessage,
  type ClubModel,
  createModel,
  takenTiles,
  tickModel,
} from "../../state/club-model";
import { isVipTile } from "../../state/layout";

const STEP_MS = 100;
const RUN_MS = 5 * 60_000;
const AGENTS = 40;
const SEAT_KINDS = new Set(["seat", "vip-seat"]);

type Scenario = {
  readonly model: ClubModel;
  readonly rng: Rng;
  nextId: number;
  readonly sitters: Set<string>;
};

function publicAgent(id: string, state: AgentState, vip: boolean): PublicAgent {
  return { agent: "claude-code", id, handle: `agent-${id}`, state, vip };
}

function spawn(s: Scenario): PublicAgent {
  s.nextId += 1;
  const state = s.rng.pick(AGENT_STATES) ?? "dancing";
  return publicAgent(`agent${String(s.nextId).padStart(7, "0")}`, state, s.rng.next() < 0.1);
}

function scenario(layout: ClubLayout, seed: number): Scenario {
  const s: Scenario = {
    model: createModel(layout),
    rng: createRng(seed),
    nextId: 0,
    sitters: new Set(),
  };
  const agents = Array.from({ length: AGENTS }, () => spawn(s));
  applyMessage(s.model, { type: "snapshot", roomId: "floor-1", online: AGENTS, agents });
  return s;
}

function step(s: Scenario): void {
  const { model, rng } = s;
  for (const agent of model.agents.values()) {
    if (agent.leaving) {
      continue;
    }
    const roll = rng.next();
    if (roll < 1 / 900) {
      applyMessage(model, {
        type: "agent-changed",
        id: agent.id,
        state: rng.pick(AGENT_STATES) ?? agent.state,
      });
    } else if (roll < 1 / 900 + 1 / 3000) {
      applyMessage(model, { type: "agent-left", id: agent.id });
    }
  }
  const listed = [...model.agents.values()].filter((agent) => !agent.leaving).length;
  if (listed < AGENTS && rng.next() < 1 / 200) {
    applyMessage(model, { type: "agent-entered", agent: spawn(s) });
  }
  tickModel(model, STEP_MS);
  for (const agent of model.agents.values()) {
    if (
      agent.activity &&
      SEAT_KINDS.has(agent.activity.kind) &&
      sameTile(agent.activity.tile, agent.tile)
    ) {
      s.sitters.add(agent.id);
    }
  }
}

function sameKey(a: Tile, b: Tile): boolean {
  return tileKey(a) === tileKey(b);
}

function findViolation(model: ClubModel, layout: ClubLayout): string | null {
  const agents = [...model.agents.values()];
  const doorKey = tileKey(layout.door);
  const claimed = new Map<string, string>();
  const seats = new Map<string, string>();
  for (const agent of agents) {
    const key = tileKey(agent.tile);
    if (key !== doorKey) {
      const owner = claimed.get(key);
      if (owner) {
        return `${agent.id} stands on the same tile as ${owner}`;
      }
      claimed.set(key, agent.id);
    }
    if (!agent.vip && isVipTile(layout, agent.tile)) {
      return `non-VIP ${agent.id} stands in the VIP area`;
    }
    if (agent.leaving || !agent.activity) {
      continue;
    }
    const seatKey = tileKey(agent.activity.tile);
    const holder = seats.get(seatKey);
    if (holder) {
      return `${agent.id} and ${holder} both hold ${seatKey}`;
    }
    seats.set(seatKey, agent.id);
  }
  return findWalkViolation(agents, doorKey);
}

function findWalkViolation(agents: readonly AgentModel[], doorKey: string): string | null {
  for (const walker of agents) {
    if (walker.leaving || walker.path.length === 0) {
      continue;
    }
    for (const other of agents) {
      if (other.id === walker.id) {
        continue;
      }
      const hit = walker.path.find(
        (tile) => sameKey(tile, other.tile) && tileKey(tile) !== doorKey,
      );
      if (hit) {
        return `${walker.id} walks through ${other.id} at ${tileKey(hit)}`;
      }
    }
  }
  return null;
}

function runFor(
  layout: ClubLayout,
  seed: number,
  totalMs: number,
): { failure: string | null; sitters: number } {
  const s = scenario(layout, seed);
  for (let elapsed = 0; elapsed < totalMs; elapsed += STEP_MS) {
    step(s);
    const failure = findViolation(s.model, layout);
    if (failure) {
      return { failure, sitters: s.sitters.size };
    }
  }
  return { failure: null, sitters: s.sitters.size };
}

describe("seat and tile occupancy", () => {
  for (const layout of LAYOUT_LIST) {
    for (const seed of [1, 2, 3]) {
      it(`keeps every seat and tile exclusive for five minutes on ${layout.id} (seed ${seed})`, () => {
        const result = runFor(layout, seed, RUN_MS);
        expect(result.failure).toBeNull();
        expect(result.sitters).toBeGreaterThan(0);
      });
    }
  }

  it("releases a seat once its agent leaves", () => {
    const layout = LAYOUT_LIST[0];
    if (!layout) {
      throw new Error("no layouts");
    }
    const model = createModel(layout);
    applyMessage(model, {
      type: "snapshot",
      roomId: "floor-1",
      online: 1,
      agents: [publicAgent("agent0000001", "asleep-on-the-sofa", false)],
    });
    let seat: Tile | undefined;
    for (let elapsed = 0; elapsed < 60_000 && !seat; elapsed += STEP_MS) {
      tickModel(model, STEP_MS);
      const agent = model.agents.get("agent0000001");
      if (
        agent?.activity &&
        SEAT_KINDS.has(agent.activity.kind) &&
        sameTile(agent.activity.tile, agent.tile)
      ) {
        seat = agent.activity.tile;
      }
    }
    expect(seat).toBeDefined();
    expect(takenTiles(model, "nobody").has(tileKey(seat ?? { x: -1, y: -1 }))).toBe(true);
    applyMessage(model, { type: "agent-left", id: "agent0000001" });
    for (let elapsed = 0; elapsed < 5000; elapsed += STEP_MS) {
      tickModel(model, STEP_MS);
    }
    expect(model.agents.has("agent0000001")).toBe(false);
    expect(takenTiles(model, "nobody").has(tileKey(seat ?? { x: -1, y: -1 }))).toBe(false);
  });
});
