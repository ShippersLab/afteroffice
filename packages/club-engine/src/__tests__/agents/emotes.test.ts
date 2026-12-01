import { describe, expect, it } from "vitest";
import { EMOTE_MS, EmotePool, emoteWish, MAX_EMOTES } from "../../agents/emotes";
import { createRng } from "../../mathematics/rng";
import { applyMessage, createModel, tickModel } from "../../state/club-model";

const rng = createRng(1);

function settle(id: string, to: "at-the-bar" | "spilled-drink") {
  const model = createModel();
  applyMessage(model, {
    type: "snapshot",
    roomId: "floor-1",
    online: 1,
    agents: [{ id, handle: "a-b-1", agent: "claude-code", state: "dancing", vip: false }],
  });
  applyMessage(model, { type: "agent-changed", id, state: to });
  return model;
}

describe("emote pool", () => {
  it("never exceeds the cap and recycles slots", () => {
    const pool = new EmotePool();
    for (let i = 0; i < MAX_EMOTES + 20; i += 1) {
      pool.spawn("note", 0, 0, rng);
    }
    expect(pool.activeCount).toBe(MAX_EMOTES);
    pool.step(EMOTE_MS + 1);
    expect(pool.activeCount).toBe(0);
    expect(pool.spawn("heart", 0, 0, rng)).toBe(true);
  });
});

describe("arrival moments", () => {
  it("celebrates on arrival at the bar with confetti", () => {
    const id = "aaaaaaaaaaaa";
    const model = settle(id, "at-the-bar");
    for (let i = 0; i < 200 && model.agents.get(id)?.moment?.kind !== "celebrate"; i += 1) {
      tickModel(model, 100);
    }
    const agent = model.agents.get(id);
    expect(agent?.moment?.kind).toBe("celebrate");
    expect(agent && emoteWish(agent, rng)?.kind).toMatch(/confetti/);
  });

  it("stumbles on error", () => {
    const id = "bbbbbbbbbbbb";
    const model = settle(id, "spilled-drink");
    for (let i = 0; i < 200 && model.agents.get(id)?.moment?.kind !== "stumble"; i += 1) {
      tickModel(model, 100);
    }
    expect(model.agents.get(id)?.moment?.kind).toBe("stumble");
  });
});
