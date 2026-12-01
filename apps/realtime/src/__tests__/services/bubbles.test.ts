import { MAX_BUBBLE_LENGTH } from "@afteroffice/core";
import { describe, expect, it } from "vitest";
import {
  BUBBLE_TEMPLATES,
  BubbleThrottle,
  type BubbleTopic,
  bubbleTopic,
  pickBubble,
} from "../../services/bubbles";

describe("bubble templates", () => {
  it("cover every state with short, clean text", () => {
    for (const topic of Object.keys(BUBBLE_TEMPLATES) as BubbleTopic[]) {
      const templates = BUBBLE_TEMPLATES[topic];
      expect(templates.length).toBeGreaterThan(4);
      for (const text of templates) {
        expect(text.length).toBeLessThanOrEqual(MAX_BUBBLE_LENGTH);
        expect(text).toMatch(/^[A-Z][A-Za-z ,'.]*$/);
      }
    }
  });
});

describe("pickBubble", () => {
  it("speaks about one time in two", () => {
    expect(pickBubble("dancing", () => 0.5)).toBeNull();
    expect(pickBubble("dancing", () => 0.1)).not.toBeNull();
  });

  it("uses a template of the given state", () => {
    const text = pickBubble("spilled-drink", () => 0);
    expect(BUBBLE_TEMPLATES["spilled-drink"]).toContain(text);
  });
});

describe("bubbleTopic", () => {
  const base = { sessionId: "s".repeat(20), roomId: "floor-1" } as const;

  it("uses the tool for work and the event for done, enter and leave", () => {
    expect(bubbleTopic({ ...base, type: "work", tool: "web" }, "dancing")).toBe("web");
    expect(bubbleTopic({ ...base, type: "done" }, "at-the-bar")).toBe("done");
    expect(bubbleTopic({ ...base, type: "leave" }, "at-the-bar")).toBe("leave");
    expect(bubbleTopic({ ...base, type: "error" }, "spilled-drink")).toBe("spilled-drink");
  });
});

describe("BubbleThrottle", () => {
  it("limits a floor and an agent", () => {
    const throttle = new BubbleThrottle(() => 0);
    expect(throttle.allow("a", 100_000)).toBe(true);
    expect(throttle.allow("b", 101_000)).toBe(false);
    expect(throttle.allow("b", 104_000)).toBe(true);
    expect(throttle.allow("a", 110_000)).toBe(false);
    expect(throttle.allow("a", 125_000)).toBe(true);
  });

  it("forgets an agent", () => {
    const throttle = new BubbleThrottle(() => 0);
    throttle.allow("a", 100_000);
    throttle.forget("a");
    expect(throttle.allow("a", 104_000)).toBe(true);
  });
});
