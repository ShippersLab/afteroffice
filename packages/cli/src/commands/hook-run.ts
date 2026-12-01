import { AgentKindSchema } from "@afteroffice/core";
import { mapClaudeHook } from "../hooks/claude-hook";
import { isHarnessAgent, mapHarnessHook } from "../hooks/harness-hook";
import { reportSignal } from "../session/session";
import { readStdin } from "./hook";

async function runHarnessHook(eventName: string, agent: string, payload: unknown): Promise<void> {
  const kind = AgentKindSchema.safeParse(agent);
  const report = mapHarnessHook(eventName, payload);
  if (!isHarnessAgent(agent) || !kind.success || report === undefined) {
    return;
  }
  const signal =
    report.signal.type === "enter" ? { type: "enter" as const, agent: kind.data } : report.signal;
  await reportSignal(report.harnessSessionId, kind.data, signal);
}

export async function runHookWorker(eventName: string, agent: string): Promise<void> {
  try {
    const payload: unknown = JSON.parse(await readStdin());
    if (agent !== "" && agent !== "claude-code") {
      await runHarnessHook(eventName, agent, payload);
      return;
    }
    const report = mapClaudeHook(eventName, payload);
    if (report !== undefined) {
      await reportSignal(report.harnessSessionId, "claude-code", report.signal);
    }
  } catch {
    return;
  }
}
