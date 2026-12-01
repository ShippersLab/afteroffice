import type { LiveMessage, PublicAgent } from "@afteroffice/core";
import { describe, expect, it } from "vitest";
import { MAIN_LAYOUT } from "../../layouts/catalog";
import { BUBBLE_MS } from "../../state/bubble-queue";
import { applyMessage, createModel, isListed, takenTiles, tickModel } from "../../state/club-model";
import type { ZoneId } from "../../state/zones";

function agent(id: string, overrides: Partial<PublicAgent> = {}): PublicAgent {
  return {
    id,
    handle: "sleepy-otter-42",
    agent: "claude-code",
    state: "dancing",
    vip: false,
    ...overrides,
  };
}

const ID_A = "aaaaaaaaaaaa";
const ID_B = "bbbbbbbbbbbb";

function inZone(zone: ZoneId, tile: { x: number; y: number }): boolean {
  return MAIN_LAYOUT.zoneTiles[zone].some((t) => t.x === tile.x && t.y === tile.y);
}

describe("club model", () => {
  it("places snapshot agents directly in their zones", () => {
    const model = createModel();
    const message: LiveMessage = {
      type: "snapshot",
      roomId: "floor-1",
      online: 2,
      agents: [agent(ID_A), agent(ID_B, { state: "at-the-bar" })],
    };
    applyMessage(model, message);
    expect(model.agents.size).toBe(2);
    expect(inZone("dance", model.agents.get(ID_A)?.tile ?? MAIN_LAYOUT.door)).toBe(true);
    expect(inZone("bar", model.agents.get(ID_B)?.tile ?? MAIN_LAYOUT.door)).toBe(true);
    expect(model.agents.get(ID_A)?.path).toEqual([]);
  });

  it("replaces everything on a new snapshot", () => {
    const model = createModel();
    applyMessage(model, { type: "agent-entered", agent: agent(ID_A) });
    applyMessage(model, { type: "snapshot", roomId: "floor-1", online: 1, agents: [agent(ID_B)] });
    expect([...model.agents.keys()]).toEqual([ID_B]);
  });

  it("spawns at the door and walks into the zone", () => {
    const model = createModel();
    applyMessage(model, { type: "agent-entered", agent: agent(ID_A) });
    const entered = model.agents.get(ID_A);
    expect(entered?.tile).toEqual(MAIN_LAYOUT.door);
    expect(entered?.path.length).toBeGreaterThan(0);
    for (let i = 0; i < 200; i += 1) {
      tickModel(model, 100);
    }
    const settled = model.agents.get(ID_A);
    expect(settled && inZone("dance", settled.tile)).toBe(true);
  });

  it("retargets when the state changes zone", () => {
    const model = createModel();
    applyMessage(model, { type: "snapshot", roomId: "floor-1", online: 1, agents: [agent(ID_A)] });
    applyMessage(model, { type: "agent-changed", id: ID_A, state: "asleep-on-the-sofa" });
    expect(model.agents.get(ID_A)?.zone).toBe("sofa");
    expect(model.agents.get(ID_A)?.path.length).toBeGreaterThan(0);
  });

  it("walks leaving agents to the door and removes them after the fade", () => {
    const model = createModel();
    applyMessage(model, { type: "snapshot", roomId: "floor-1", online: 1, agents: [agent(ID_A)] });
    applyMessage(model, { type: "agent-left", id: ID_A });
    const removed: string[] = [];
    for (let i = 0; i < 300 && model.agents.size > 0; i += 1) {
      removed.push(...tickModel(model, 100));
    }
    expect(removed).toEqual([ID_A]);
    expect(model.agents.size).toBe(0);
  });

  it("shows a bubble for a few seconds and ignores online messages", () => {
    const model = createModel();
    applyMessage(model, { type: "snapshot", roomId: "floor-1", online: 1, agents: [agent(ID_A)] });
    applyMessage(model, { type: "bubble", id: ID_A, text: "<b>hi</b>" });
    expect(model.agents.get(ID_A)?.bubble?.text).toBe("<b>hi</b>");
    applyMessage(model, { type: "online", online: 9 });
    tickModel(model, BUBBLE_MS + 1);
    expect(model.agents.get(ID_A)?.bubble).toBeNull();
  });

  it("renames an agent in place", () => {
    const model = createModel();
    applyMessage(model, { type: "snapshot", roomId: "floor-1", online: 1, agents: [agent(ID_A)] });
    applyMessage(model, { type: "agent-renamed", id: ID_A, handle: "new-otter-42" });
    expect(model.agents.get(ID_A)?.handle).toBe("new-otter-42");
  });

  it("ignores renames for missing agents", () => {
    const model = createModel();
    applyMessage(model, { type: "agent-renamed", id: ID_B, handle: "new-otter-42" });
    expect(model.agents.size).toBe(0);
  });

  it("keeps VIP agents in the VIP corner and handles 80 agents", () => {
    const model = createModel();
    const agents = Array.from({ length: 80 }, (_, i) =>
      agent(`a${String(i).padStart(11, "0")}`, {
        vip: i < 12,
        state: i % 2 === 0 ? "dancing" : "at-the-bar",
      }),
    );
    applyMessage(model, { type: "snapshot", roomId: "floor-1", online: 80, agents });
    const vipAgents = [...model.agents.values()].filter((member) => member.vip);
    expect(vipAgents).toHaveLength(12);
    expect(vipAgents.every((member) => inZone("vip", member.tile))).toBe(true);
    for (let i = 0; i < 100; i += 1) {
      tickModel(model, 100);
    }
    expect(model.agents.size).toBe(80);
  });
});

describe("leave and enter transitions", () => {
  it("does not animate a snapshot", () => {
    const model = createModel();
    applyMessage(model, { type: "snapshot", roomId: "floor-1", online: 1, agents: [agent(ID_A)] });
    const placed = model.agents.get(ID_A);
    const tile = placed?.tile;
    tickModel(model, 100);
    expect(model.agents.get(ID_A)?.path).toEqual([]);
    expect(model.agents.get(ID_A)?.tile).toEqual(tile);
  });

  it("unlists a leaving agent and frees its tile for others", () => {
    const model = createModel();
    applyMessage(model, {
      type: "snapshot",
      roomId: "floor-1",
      online: 2,
      agents: [agent(ID_A), agent(ID_B)],
    });
    const start = model.agents.get(ID_A)?.tile;
    applyMessage(model, { type: "agent-left", id: ID_A });
    const leaving = model.agents.get(ID_A);
    expect(leaving && isListed(leaving)).toBe(false);
    expect(takenTiles(model, ID_B).has(`${start?.x},${start?.y}`)).toBe(true);
    tickModel(model, 5000);
    expect(takenTiles(model, ID_B).has(`${start?.x},${start?.y}`)).toBe(false);
  });

  it("keeps a leaving agent heading to the door when its state changes", () => {
    const model = createModel();
    applyMessage(model, { type: "snapshot", roomId: "floor-1", online: 1, agents: [agent(ID_A)] });
    applyMessage(model, { type: "agent-left", id: ID_A });
    applyMessage(model, { type: "agent-changed", id: ID_A, state: "asleep-on-the-sofa" });
    const walking = model.agents.get(ID_A);
    expect(walking?.path[walking.path.length - 1]).toEqual(MAIN_LAYOUT.door);
    expect(walking?.zone).toBe("dance");
  });

  it("walks to the door before the fade removes the agent", () => {
    const model = createModel();
    applyMessage(model, { type: "snapshot", roomId: "floor-1", online: 1, agents: [agent(ID_A)] });
    applyMessage(model, { type: "agent-left", id: ID_A });
    for (let i = 0; i < 300 && (model.agents.get(ID_A)?.path.length ?? 0) > 0; i += 1) {
      tickModel(model, 100);
    }
    expect(model.agents.get(ID_A)?.tile).toEqual(MAIN_LAYOUT.door);
    expect(model.agents.get(ID_A)?.fade).toBe(1);
    expect(tickModel(model, 100)).toEqual([]);
    expect(model.agents.get(ID_A)?.fade).toBeLessThan(1);
  });

  it("drops bubbles and queued bubbles once an agent leaves", () => {
    const model = createModel();
    applyMessage(model, { type: "snapshot", roomId: "floor-1", online: 1, agents: [agent(ID_A)] });
    applyMessage(model, { type: "bubble", id: ID_A, text: "one" });
    applyMessage(model, { type: "bubble", id: ID_A, text: "two" });
    applyMessage(model, { type: "agent-left", id: ID_A });
    applyMessage(model, { type: "bubble", id: ID_A, text: "three" });
    expect(model.agents.get(ID_A)?.bubbleQueue).toEqual([]);
    expect(model.agents.get(ID_A)?.bubble?.text).toBe("one");
  });

  it("flips vip on a known agent without moving it or changing its state", () => {
    const model = createModel();
    applyMessage(model, { type: "snapshot", roomId: "floor-1", online: 1, agents: [agent(ID_A)] });
    const before = model.agents.get(ID_A);
    const tile = before?.tile;
    applyMessage(model, { type: "agent-vip", id: ID_A, vip: true });
    const after = model.agents.get(ID_A);
    expect(after?.vip).toBe(true);
    expect(after?.state).toBe("dancing");
    expect(after?.shown).toBe("dancing");
    expect(after?.tile).toEqual(tile);
    expect(after?.path).toEqual([]);
  });

  it("ignores agent-vip for an unknown agent", () => {
    const model = createModel();
    applyMessage(model, { type: "snapshot", roomId: "floor-1", online: 1, agents: [agent(ID_A)] });
    applyMessage(model, { type: "agent-vip", id: ID_B, vip: true });
    expect([...model.agents.keys()]).toEqual([ID_A]);
    expect(model.agents.get(ID_A)?.vip).toBe(false);
  });

  it("keeps vip set when agent-vip arrives for a VIP agent again", () => {
    const model = createModel();
    applyMessage(model, {
      type: "snapshot",
      roomId: "floor-1",
      online: 1,
      agents: [agent(ID_A, { vip: true })],
    });
    const before = model.agents.get(ID_A);
    const tile = before?.tile;
    applyMessage(model, { type: "agent-vip", id: ID_A, vip: true });
    const after = model.agents.get(ID_A);
    expect(after?.vip).toBe(true);
    expect(after?.tile).toEqual(tile);
    expect(after?.state).toBe("dancing");
    expect(after?.path).toEqual([]);
  });

  it("shows an entering agent at the door, not in its zone", () => {
    const model = createModel();
    applyMessage(model, { type: "agent-entered", agent: agent(ID_A) });
    expect(model.agents.get(ID_A)?.tile).toEqual(MAIN_LAYOUT.door);
    expect(model.agents.size).toBe(1);
  });
});

describe("shown state", () => {
  it("shows what the agent is doing where it stands", () => {
    const model = createModel();
    const agents = Array.from({ length: 12 }, (_, index) =>
      agent(`sleeper${String(index).padStart(5, "0")}`, { state: "asleep-on-the-sofa" }),
    );
    applyMessage(model, { type: "snapshot", roomId: "floor-1", online: 12, agents });
    const shown = [...model.agents.values()].map((entry) => entry.shown);
    expect(shown.filter((state) => state === "asleep-on-the-sofa").length).toBeGreaterThan(0);
    expect(shown.filter((state) => state === "dancing").length).toBeGreaterThan(0);
    for (const entry of model.agents.values()) {
      const onSofa = inZone("sofa", entry.tile);
      expect(entry.shown === "asleep-on-the-sofa").toBe(onSofa);
    }
  });
});
