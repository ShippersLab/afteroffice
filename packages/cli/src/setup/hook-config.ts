import { homedir } from "node:os";
import { join } from "node:path";

export const SETUP_AGENTS = ["codex", "gemini-cli", "cursor", "grok", "copilot-cli"] as const;

export type SetupAgent = (typeof SETUP_AGENTS)[number];

export type HookConfigPlan = {
  path: string;
  shared: boolean;
  hooks: Record<string, unknown[]>;
};

type Entry = (event: string, command: string) => unknown;

type Layout = {
  path: () => string;
  shared: boolean;
  events: readonly string[];
  entry: Entry;
};

const SECONDS = 3;
const MILLISECONDS = 3000;

const claudeStyle: Entry = (_event, command) => ({
  hooks: [{ type: "command", command, timeout: SECONDS }],
});

const LAYOUTS: Record<SetupAgent, Layout> = {
  codex: {
    path: () => join(process.env.CODEX_HOME ?? join(homedir(), ".codex"), "hooks.json"),
    shared: true,
    events: [
      "SessionStart",
      "PreToolUse",
      "PermissionRequest",
      "Stop",
      "SubagentStart",
      "PreCompact",
      "SessionEnd",
    ],
    entry: claudeStyle,
  },
  "gemini-cli": {
    path: () => join(homedir(), ".gemini", "settings.json"),
    shared: true,
    events: ["SessionStart", "BeforeTool", "Notification", "AfterAgent", "SessionEnd"],
    entry: (_event, command) => ({
      hooks: [{ name: "afteroffice", type: "command", command, timeout: MILLISECONDS }],
    }),
  },
  cursor: {
    path: () => join(homedir(), ".cursor", "hooks.json"),
    shared: true,
    events: [
      "sessionStart",
      "postToolUse",
      "postToolUseFailure",
      "preCompact",
      "stop",
      "sessionEnd",
    ],
    entry: (_event, command) => ({ command }),
  },
  grok: {
    path: () => join(homedir(), ".grok", "hooks", "afteroffice.json"),
    shared: false,
    events: [
      "SessionStart",
      "PreToolUse",
      "PostToolUseFailure",
      "Notification",
      "Stop",
      "SubagentStart",
      "PreCompact",
      "SessionEnd",
    ],
    entry: claudeStyle,
  },
  "copilot-cli": {
    path: () => join(homedir(), ".copilot", "hooks", "afteroffice.json"),
    shared: false,
    events: [
      "sessionStart",
      "postToolUse",
      "postToolUseFailure",
      "notification",
      "agentStop",
      "sessionEnd",
    ],
    entry: (_event, command) => ({ type: "command", bash: command, timeoutSec: SECONDS }),
  },
};

export function isSetupAgent(name: string): name is SetupAgent {
  return (SETUP_AGENTS as readonly string[]).includes(name);
}

export function hookCommand(binary: string, event: string, agent: SetupAgent): string {
  const quoted = /^[\w./-]+$/.test(binary) ? binary : `"${binary}"`;
  return `${quoted} hook ${event} ${agent} >/dev/null 2>&1 || true`;
}

export function planHookConfig(agent: SetupAgent, binary: string): HookConfigPlan {
  const layout = LAYOUTS[agent];
  const hooks: Record<string, unknown[]> = {};
  for (const event of layout.events) {
    hooks[event] = [layout.entry(event, hookCommand(binary, event, agent))];
  }
  return { path: layout.path(), shared: layout.shared, hooks };
}

export function documentFor(agent: SetupAgent, hooks: Record<string, unknown[]>): object {
  return agent === "cursor" || agent === "copilot-cli" ? { version: 1, hooks } : { hooks };
}
