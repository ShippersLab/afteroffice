import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { documentFor, isSetupAgent, planHookConfig, SETUP_AGENTS } from "../setup/hook-config";
import { mergeHooks } from "../setup/merge-hooks";

async function readJson(path: string): Promise<{ ok: true; value: unknown } | { ok: false }> {
  let raw: string;
  try {
    raw = await readFile(path, "utf8");
  } catch {
    return { ok: true, value: undefined };
  }
  if (raw.trim().length === 0) {
    return { ok: true, value: undefined };
  }
  try {
    return { ok: true, value: JSON.parse(raw) };
  } catch {
    return { ok: false };
  }
}

export async function runSetup(agent: string): Promise<number> {
  if (!isSetupAgent(agent)) {
    process.stderr.write(`Usage: afteroffice setup <${SETUP_AGENTS.join("|")}>\n`);
    return 1;
  }
  const plan = planHookConfig(agent, process.env.AFTEROFFICE_BIN ?? "afteroffice");
  const document = documentFor(agent, plan.hooks);
  let output: unknown = document;
  if (plan.shared) {
    const existing = await readJson(plan.path);
    if (!existing.ok) {
      process.stderr.write(`Could not parse ${plan.path}. Add these hooks yourself:\n`);
      process.stderr.write(`${JSON.stringify(document, null, 2)}\n`);
      return 1;
    }
    output = mergeHooks(existing.value, plan.hooks, agent === "cursor");
    if (output === undefined) {
      process.stderr.write(`Unexpected shape in ${plan.path}. Add the hooks yourself.\n`);
      return 1;
    }
  }
  await mkdir(dirname(plan.path), { recursive: true });
  await writeFile(plan.path, `${JSON.stringify(output, null, 2)}\n`);
  process.stdout.write(`Hooks for ${agent} written to ${plan.path}\n`);
  return 0;
}
