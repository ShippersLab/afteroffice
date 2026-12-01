const OWN_ENTRY = /afteroffice"? hook /;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isOwn(entry: unknown): boolean {
  return OWN_ENTRY.test(JSON.stringify(entry));
}

export function mergeHooks(
  existing: unknown,
  hooks: Record<string, unknown[]>,
  version: boolean,
): Record<string, unknown> | undefined {
  const base = existing === undefined ? {} : existing;
  if (!isRecord(base)) {
    return undefined;
  }
  const current = base.hooks === undefined ? {} : base.hooks;
  if (!isRecord(current)) {
    return undefined;
  }
  const merged: Record<string, unknown> = { ...current };
  for (const [event, entries] of Object.entries(hooks)) {
    const previous = merged[event] === undefined ? [] : merged[event];
    if (!Array.isArray(previous)) {
      return undefined;
    }
    merged[event] = [...previous.filter((entry) => !isOwn(entry)), ...entries];
  }
  return { ...(version ? { version: 1 } : {}), ...base, hooks: merged };
}
