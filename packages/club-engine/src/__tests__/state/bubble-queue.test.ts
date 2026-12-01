import { describe, expect, it } from "vitest";
import {
  BUBBLE_MS,
  bubbleAlpha,
  cleanBubbleText,
  MAX_QUEUED_BUBBLES,
  MAX_VISIBLE_BUBBLES,
  visibleBubbles,
} from "../../state/bubble-queue";
import { applyMessage, createModel, tickModel } from "../../state/club-model";

const ids = Array.from({ length: 8 }, (_, i) => `agent${String(i).padStart(7, "0")}`);

function room(count: number) {
  const model = createModel();
  applyMessage(model, {
    type: "snapshot",
    roomId: "floor-1",
    online: count,
    agents: ids.slice(0, count).map((id) => ({
      id,
      handle: `h-${id}`,
      agent: "claude-code" as const,
      state: "dancing" as const,
      vip: false,
    })),
  });
  return model;
}

describe("bubble queue", () => {
  it("cleans and caps text", () => {
    expect(cleanBubbleText("  hi—there  ")).toBe("hithere");
    expect(cleanBubbleText("x".repeat(60))).toHaveLength(28);
  });

  it("caps visible bubbles and promotes queued ones", () => {
    const model = room(8);
    for (const id of ids) {
      applyMessage(model, { type: "bubble", id, text: "hello" });
    }
    expect(visibleBubbles(model)).toBe(MAX_VISIBLE_BUBBLES);
    tickModel(model, BUBBLE_MS + 1);
    expect(visibleBubbles(model)).toBe(MAX_VISIBLE_BUBBLES);
    tickModel(model, BUBBLE_MS + 1);
    expect(visibleBubbles(model)).toBe(0);
  });

  it("queues several bubbles per agent and drops overflow", () => {
    const model = room(1);
    const id = ids[0] ?? "";
    for (let i = 0; i < 6; i += 1) {
      applyMessage(model, { type: "bubble", id, text: `m${i}` });
    }
    expect(model.agents.get(id)?.bubbleQueue).toHaveLength(MAX_QUEUED_BUBBLES);
    expect(model.agents.get(id)?.bubble?.text).toBe("m0");
    tickModel(model, BUBBLE_MS + 1);
    expect(model.agents.get(id)?.bubble?.text).toBe("m1");
  });

  it("fades in and out", () => {
    expect(bubbleAlpha({ text: "a", age: 0, ttl: BUBBLE_MS })).toBe(0);
    expect(bubbleAlpha({ text: "a", age: 1000, ttl: 3000 })).toBe(1);
    expect(bubbleAlpha({ text: "a", age: 3900, ttl: 100 })).toBeLessThan(0.5);
  });
});
