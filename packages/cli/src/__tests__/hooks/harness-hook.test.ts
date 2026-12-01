import { describe, expect, it } from "vitest";
import { mapHarnessHook } from "../../hooks/harness-hook";

describe("mapHarnessHook", () => {
  it("maps snake case payloads from codex, gemini and goose", () => {
    const base = { session_id: "s1" };
    expect(mapHarnessHook("SessionStart", base)?.signal).toEqual({ type: "enter" });
    expect(mapHarnessHook("PreToolUse", { ...base, tool_name: "apply_patch" })?.signal).toEqual({
      type: "work",
      tool: "edit",
    });
    expect(
      mapHarnessHook("BeforeTool", { ...base, tool_name: "run_shell_command" })?.signal,
    ).toEqual({ type: "work", tool: "bash" });
    expect(mapHarnessHook("PermissionRequest", base)?.signal).toEqual({ type: "waiting" });
    expect(mapHarnessHook("AfterAgent", base)?.signal).toEqual({ type: "done" });
    expect(mapHarnessHook("SessionEnd", base)?.signal).toEqual({ type: "leave" });
  });

  it("maps camel case payloads from grok and copilot", () => {
    const base = { sessionId: "s2" };
    expect(mapHarnessHook("preToolUse", { ...base, toolName: "read_file" })?.signal).toEqual({
      type: "work",
      tool: "read",
    });
    expect(mapHarnessHook("agentStop", base)?.signal).toEqual({ type: "done" });
    expect(mapHarnessHook("errorOccurred", base)?.signal).toEqual({ type: "error" });
  });

  it("uses the conversation id from cursor", () => {
    expect(mapHarnessHook("stop", { conversation_id: "c1" })?.harnessSessionId).toBe("c1");
  });

  it("maps notifications by type", () => {
    const base = { session_id: "s3" };
    expect(
      mapHarnessHook("Notification", { ...base, notification_type: "ToolPermission" })?.signal,
    ).toEqual({ type: "waiting" });
    expect(
      mapHarnessHook("Notification", { ...base, notification_type: "idle_prompt" })?.signal,
    ).toEqual({ type: "idle" });
    expect(mapHarnessHook("Notification", { ...base, notification_type: "other" })).toBeUndefined();
  });

  it("drops unknown events and payloads without a session", () => {
    expect(mapHarnessHook("Nope", { session_id: "s" })).toBeUndefined();
    expect(mapHarnessHook("Stop", {})).toBeUndefined();
    expect(mapHarnessHook("Stop", "text")).toBeUndefined();
  });

  it("never carries prompts, paths or commands", () => {
    const report = mapHarnessHook("PreToolUse", {
      session_id: "s4",
      tool_name: "Bash",
      tool_input: { command: "cat /home/me/.ssh/id_rsa" },
      prompt: "secret",
      cwd: "/home/me/private",
    });
    expect(JSON.stringify(report)).not.toMatch(/ssh|secret|private/);
  });
});
