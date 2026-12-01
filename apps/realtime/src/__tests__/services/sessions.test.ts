import { describe, expect, it } from "vitest";
import {
  hasSession,
  oldestSession,
  withoutExpired,
  withoutSession,
  withSession,
} from "../../services/sessions";

describe("sessions", () => {
  it("adds, removes and checks sessions", () => {
    const sessions = withSession({ a: 1 }, "b", 2, 16);
    expect(hasSession(sessions, "b")).toBe(true);
    expect(withoutSession(sessions, "a")).toEqual({ b: 2 });
    expect(oldestSession(sessions)).toBe(1);
    expect(oldestSession({})).toBeNull();
  });

  it("evicts the oldest sessions over the cap and keeps the new one", () => {
    const sessions = withSession({ a: 5, b: 1, c: 3 }, "d", 9, 3);
    expect(Object.keys(sessions).toSorted()).toEqual(["a", "c", "d"]);
  });

  it("drops expired sessions", () => {
    expect(withoutExpired({ a: 1, b: 10 }, 5)).toEqual({ b: 10 });
  });
});
