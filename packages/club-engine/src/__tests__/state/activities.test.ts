import type { AgentState, LiveMessage, PublicAgent } from "@afteroffice/core";
import { describe, expect, it } from "vitest";
import { LAYOUT_LIST, MAIN_LAYOUT } from "../../layouts/catalog";
import type { ClubLayout } from "../../layouts/types";
import { type Tile, tileKey } from "../../mathematics/iso";
import { findPath } from "../../mathematics/pathing";
import { activitySpots } from "../../state/activity-spots";
import {
  type AgentModel,
  applyMessage,
  type ClubModel,
  createModel,
  takenTiles,
  tickModel,
} from "../../state/club-model";
import { isVipTile } from "../../state/layout";
import { rulesFor } from "../../state/path-rules";

const base = { agent: "claude-code" } as const;

function build(
  agents: Array<{ id: string; state: AgentState; vip?: boolean }>,
  layout = MAIN_LAYOUT,
): ClubModel {
  const model = createModel(layout);
  const message: LiveMessage = {
    type: "snapshot",
    roomId: "floor-1",
    online: agents.length,
    agents: agents.map(
      (entry): PublicAgent => ({
        ...base,
        id: entry.id,
        handle: `agent-${entry.id.slice(0, 4)}`,
        state: entry.state,
        vip: entry.vip ?? false,
      }),
    ),
  };
  applyMessage(model, message);
  return model;
}

function ids(count: number, prefix: string): string[] {
  return Array.from({ length: count }, (_, index) => `${prefix}${String(index).padStart(3, "0")}`);
}

function run(
  model: ClubModel,
  totalMs: number,
  stepMs = 100,
  observe?: (model: ClubModel) => void,
): void {
  for (let elapsed = 0; elapsed < totalMs; elapsed += stepMs) {
    tickModel(model, stepMs);
    observe?.(model);
  }
}

function zoneTileKeys(layout: ClubLayout, zone: "vip" | "dance" | "sofa" | "bar"): Set<string> {
  return new Set(layout.zoneTiles[zone].map(tileKey));
}

describe("activity spots", () => {
  it("derives pool spots on the main floor only", () => {
    expect(activitySpots(MAIN_LAYOUT).pool.length).toBeGreaterThan(0);
    for (const layout of LAYOUT_LIST.filter((item) => item !== MAIN_LAYOUT)) {
      expect(activitySpots(layout).pool).toEqual([]);
    }
  });

  it("keeps every spot walkable and reachable from the door", () => {
    for (const layout of LAYOUT_LIST) {
      const spots = activitySpots(layout);
      for (const tile of spots.pool) {
        expect(findPath(layout.door, tile, rulesFor(layout, false))).not.toBeNull();
      }
      for (const tile of spots.vipSeats) {
        expect(isVipTile(layout, tile)).toBe(true);
        expect(findPath(layout.door, tile, rulesFor(layout, true))).not.toBeNull();
      }
      for (const zone of ["sofa", "bar", "dance"] as const) {
        for (const tile of layout.zoneTiles[zone]) {
          expect(findPath(layout.door, tile, rulesFor(layout, false))).not.toBeNull();
        }
      }
    }
  });

  it("keeps pool spots out of the VIP area", () => {
    for (const tile of activitySpots(MAIN_LAYOUT).pool) {
      expect(isVipTile(MAIN_LAYOUT, tile)).toBe(false);
    }
  });
});

describe("activities", () => {
  it("never shares a spot between two agents at the same time", () => {
    const model = build([
      ...ids(10, "d").map((id) => ({ id, state: "dancing" as const })),
      ...ids(6, "b").map((id) => ({ id, state: "at-the-bar" as const })),
      ...ids(6, "s").map((id) => ({ id, state: "asleep-on-the-sofa" as const })),
    ]);
    const clashes: string[] = [];
    run(model, 240_000, 200, (current) => {
      const claimed = new Set<string>();
      for (const agent of current.agents.values()) {
        if (agent.activity) {
          const key = tileKey(agent.activity.tile);
          if (claimed.has(key)) {
            clashes.push(key);
          }
          claimed.add(key);
        }
      }
    });
    expect(clashes).toEqual([]);
  });

  it("keeps VIP agents inside the VIP area and never lets others in", () => {
    const model = build([
      ...ids(4, "v").map((id) => ({ id, state: "dancing" as const, vip: true })),
      ...ids(8, "n").map((id) => ({ id, state: "dancing" as const })),
    ]);
    const vip = zoneTileKeys(MAIN_LAYOUT, "vip");
    const seated = new Set<string>();
    const strays: string[] = [];
    run(model, 300_000, 200, (current) => {
      for (const agent of current.agents.values()) {
        const tiles = [agent.tile, ...agent.path, agent.activity?.tile].filter(
          (tile): tile is Tile => tile !== undefined,
        );
        for (const tile of tiles) {
          const inside = vip.has(tileKey(tile));
          const allowed = agent.vip && !agent.leaving ? inside : !inside;
          if (!allowed) {
            strays.push(`${agent.id}:${tileKey(tile)}`);
          }
        }
        if (agent.vip && agent.activity) {
          seated.add(agent.id);
        }
      }
    });
    expect(strays).toEqual([]);
    expect(seated.size).toBeGreaterThan(0);
  });

  it("walks a drinker to the bar, toasts, then dances", () => {
    const model = build([{ id: "drinker0001", state: "at-the-bar" }]);
    const kinds: string[] = [];
    run(model, 400_000, 200, (current) => {
      const kind = current.agents.get("drinker0001")?.activity?.kind;
      if (kind && kinds.at(-1) !== kind) {
        kinds.push(kind);
      }
    });
    expect(kinds).toContain("drink");
    expect(kinds).toContain("toast");
    expect(kinds).toContain("dance");
    expect(kinds.indexOf("drink")).toBeLessThan(kinds.indexOf("toast"));
    expect(kinds.indexOf("toast")).toBeLessThan(kinds.indexOf("dance"));
  });

  it("clears the activity when the agent leaves", () => {
    const model = build([{ id: "leaver00001", state: "asleep-on-the-sofa" }]);
    run(model, 20_000, 200);
    const agent = model.agents.get("leaver00001") as AgentModel;
    applyMessage(model, { type: "agent-left", id: "leaver00001" });
    expect(agent.activity).toBeNull();
  });

  it("picks the same seats for the same seed", () => {
    const roster = ids(5, "r").map((id) => ({ id, state: "asleep-on-the-sofa" as const }));
    const trace = (): string[] => {
      const model = build(roster);
      const seats: string[] = [];
      run(model, 200_000, 200, (current) => {
        for (const agent of [...current.agents.values()].toSorted((a, b) =>
          a.id < b.id ? -1 : 1,
        )) {
          if (agent.activity) {
            seats.push(`${agent.id}:${tileKey(agent.activity.tile)}`);
          }
        }
      });
      return seats;
    };
    expect(trace()).toEqual(trace());
  });

  it("reserves the activity tile in takenTiles", () => {
    const model = build([{ id: "sitter00001", state: "asleep-on-the-sofa" }]);
    run(model, 20_000, 200);
    const agent = model.agents.get("sitter00001") as AgentModel;
    const activityTile = agent.activity?.tile;
    expect(activityTile).toBeDefined();
    expect(takenTiles(model, "other").has(tileKey(activityTile ?? { x: -1, y: -1 }))).toBe(true);
  });
});
