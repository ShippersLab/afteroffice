import { describe, expect, it } from "vitest";
import { isLocked, recordFailure, sameText } from "../../services/vip";

const WINDOW_MS = 900_000;

describe("vip attempts", () => {
  it("starts a window on the first failure", () => {
    expect(recordFailure(null, 1_000)).toEqual({ count: 1, since: 1_000 });
  });

  it("counts failures inside the window and keeps its start", () => {
    expect(recordFailure({ count: 4, since: 1_000 }, 2_000)).toEqual({ count: 5, since: 1_000 });
  });

  it("starts a new window once the old one has passed", () => {
    expect(recordFailure({ count: 9, since: 0 }, WINDOW_MS)).toEqual({
      count: 1,
      since: WINDOW_MS,
    });
  });

  it("locks after 10 failures inside the window and unlocks after it", () => {
    const state = { count: 10, since: 0 };
    expect(isLocked(state, WINDOW_MS - 1)).toBe(true);
    expect(isLocked(state, WINDOW_MS)).toBe(false);
    expect(isLocked({ count: 9, since: 0 }, 1)).toBe(false);
    expect(isLocked(null, 1)).toBe(false);
  });
});

describe("sameText", () => {
  it("matches equal text only", () => {
    expect(sameText("abc", "abc")).toBe(true);
    expect(sameText("abc", "abd")).toBe(false);
    expect(sameText("abc", "abcd")).toBe(false);
  });
});
