import { z } from "zod";
import type { SessionSignal } from "../utilities/signal";
import { mapToolNameToCategory } from "./tool-category";

const Id = z.string().min(1).max(512);

const HarnessPayloadSchema = z.object({
  session_id: Id.optional(),
  sessionId: Id.optional(),
  conversation_id: Id.optional(),
  tool_name: z.string().max(256).optional(),
  toolName: z.string().max(256).optional(),
  notification_type: z.string().max(64).optional(),
});

export const HARNESS_AGENTS = [
  "codex",
  "gemini-cli",
  "cursor",
  "grok",
  "copilot-cli",
  "goose",
] as const;

export type HarnessAgent = (typeof HARNESS_AGENTS)[number];

export type HarnessSignal = Exclude<SessionSignal, { type: "enter" }> | { type: "enter" };

export type HarnessReport = { harnessSessionId: string; signal: HarnessSignal };

export function isHarnessAgent(name: string): name is HarnessAgent {
  return (HARNESS_AGENTS as readonly string[]).includes(name);
}

function waitingOrIdle(notificationType: string | undefined): HarnessSignal | undefined {
  if (notificationType === "idle_prompt") {
    return { type: "idle" };
  }
  const asksPermission =
    notificationType === undefined ||
    notificationType === "permission_prompt" ||
    notificationType === "ToolPermission";
  return asksPermission ? { type: "waiting" } : undefined;
}

function signalFor(
  eventName: string,
  toolName: string | undefined,
  notificationType: string | undefined,
): HarnessSignal | undefined {
  switch (eventName.toLowerCase()) {
    case "sessionstart":
      return { type: "enter" };
    case "pretooluse":
    case "posttooluse":
    case "beforetool":
      return { type: "work", tool: mapToolNameToCategory(toolName ?? "") };
    case "beforeshellexecution":
      return { type: "work", tool: "bash" };
    case "afterfileedit":
      return { type: "work", tool: "edit" };
    case "subagentstart":
      return { type: "work", tool: "subagent" };
    case "posttoolusefailure":
    case "erroroccurred":
      return { type: "error" };
    case "permissionrequest":
      return { type: "waiting" };
    case "notification":
      return waitingOrIdle(notificationType);
    case "stop":
    case "agentstop":
    case "afteragent":
      return { type: "done" };
    case "precompact":
      return { type: "idle" };
    case "sessionend":
      return { type: "leave" };
    default:
      return undefined;
  }
}

export function mapHarnessHook(eventName: string, payload: unknown): HarnessReport | undefined {
  const parsed = HarnessPayloadSchema.safeParse(payload);
  if (!parsed.success) {
    return undefined;
  }
  const data = parsed.data;
  const harnessSessionId = data.session_id ?? data.sessionId ?? data.conversation_id;
  if (harnessSessionId === undefined) {
    return undefined;
  }
  const signal = signalFor(eventName, data.tool_name ?? data.toolName, data.notification_type);
  if (signal === undefined) {
    return undefined;
  }
  return { harnessSessionId, signal };
}
