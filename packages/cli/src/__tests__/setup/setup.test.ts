import { describe, expect, it } from "vitest";
import { documentFor, hookCommand, isSetupAgent, planHookConfig } from "../../setup/hook-config";
import { mergeHooks } from "../../setup/merge-hooks";

describe("hook config", () => {
  it("builds silent commands", () => {
    expect(hookCommand("afteroffice", "Stop", "codex")).toBe(
      "afteroffice hook Stop codex >/dev/null 2>&1 || true",
    );
    expect(hookCommand("/my dir/afteroffice", "Stop", "codex")).toContain('"/my dir/afteroffice"');
  });

  it("plans every supported agent", () => {
    for (const agent of ["codex", "gemini-cli", "cursor", "grok", "copilot-cli"] as const) {
      const plan = planHookConfig(agent, "afteroffice");
      expect(Object.keys(plan.hooks).length).toBeGreaterThan(3);
      expect(JSON.stringify(plan.hooks)).toContain(`hook`);
      expect(JSON.stringify(plan.hooks)).toContain(agent);
    }
    expect(isSetupAgent("aider")).toBe(false);
  });

  it("adds a version for cursor and copilot documents", () => {
    const cursor = planHookConfig("cursor", "afteroffice");
    expect(documentFor("cursor", cursor.hooks)).toMatchObject({ version: 1 });
    const codex = planHookConfig("codex", "afteroffice");
    expect(documentFor("codex", codex.hooks)).not.toHaveProperty("version");
  });
});

describe("mergeHooks", () => {
  const plan = planHookConfig("gemini-cli", "afteroffice");

  it("keeps the user hooks and other keys", () => {
    const existing = {
      theme: "dark",
      hooks: { BeforeTool: [{ hooks: [{ type: "command", command: "./mine.sh" }] }] },
    };
    const merged = mergeHooks(existing, plan.hooks, false);
    expect(merged).toMatchObject({ theme: "dark" });
    const hooks = (merged?.hooks ?? {}) as Record<string, unknown[]>;
    const entries = hooks.BeforeTool ?? [];
    expect(entries).toHaveLength(2);
    expect(JSON.stringify(entries[0])).toContain("mine.sh");
  });

  it("is idempotent", () => {
    const once = mergeHooks(undefined, plan.hooks, false);
    const twice = mergeHooks(once, plan.hooks, false);
    expect(twice).toEqual(once);
  });

  it("refuses unexpected shapes", () => {
    expect(mergeHooks([], plan.hooks, false)).toBeUndefined();
    expect(mergeHooks({ hooks: "x" }, plan.hooks, false)).toBeUndefined();
    expect(mergeHooks({ hooks: { BeforeTool: "x" } }, plan.hooks, false)).toBeUndefined();
  });
});
