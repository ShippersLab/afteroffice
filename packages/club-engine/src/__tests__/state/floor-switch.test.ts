import type { PublicAgent } from "@afteroffice/core";
import { describe, expect, it } from "vitest";
import { MAIN_LAYOUT } from "../../layouts/catalog";
import { applyMessage, createModel } from "../../state/club-model";

const agent = (id: string, handle: string): PublicAgent => ({
  id,
  handle,
  agent: "claude-code",
  state: "dancing",
  vip: false,
});

describe("floor switch", () => {
  it("shows the agents of the new floor after an empty snapshot", () => {
    const model = createModel(MAIN_LAYOUT);
    applyMessage(model, {
      type: "snapshot",
      roomId: "floor-1",
      online: 1,
      agents: [agent("aaaaaaaaaaaa", "sleepy-otter-42")],
    });
    applyMessage(model, { type: "snapshot", roomId: "floor-2", online: 0, agents: [] });
    applyMessage(model, {
      type: "snapshot",
      roomId: "floor-2",
      online: 2,
      agents: [agent("bbbbbbbbbbbb", "brave-fox-7"), agent("cccccccccccc", "calm-owl-3")],
    });
    expect([...model.agents.keys()].toSorted()).toEqual(["bbbbbbbbbbbb", "cccccccccccc"]);
    expect(model.agents.get("bbbbbbbbbbbb")?.leaving).toBe(false);
  });
});
