import { describe, expect, it } from "vitest";
import { parseAgentParam } from "../agent-param";

describe("parseAgentParam", () => {
  it("reads a valid handle", () => {
    expect(parseAgentParam("?agent=sleepy-otter-42&floor=2")).toBe("sleepy-otter-42");
  });

  it("ignores a missing or invalid handle", () => {
    expect(parseAgentParam("?floor=2")).toBeUndefined();
    expect(parseAgentParam("?agent=a")).toBeUndefined();
    expect(parseAgentParam("?agent=" + "x".repeat(40))).toBeUndefined();
  });
});
