export type Sessions = Record<string, number>;

export function withSession(
  sessions: Sessions,
  sessionId: string,
  now: number,
  cap: number,
): Sessions {
  const next: Sessions = { ...sessions, [sessionId]: now };
  const ids = Object.keys(next);
  if (ids.length <= cap) {
    return next;
  }
  const oldest = ids
    .filter((id) => id !== sessionId)
    .toSorted((a, b) => (next[a] ?? 0) - (next[b] ?? 0))
    .slice(0, ids.length - cap);
  for (const id of oldest) {
    delete next[id];
  }
  return next;
}

export function withoutSession(sessions: Sessions, sessionId: string): Sessions {
  const next = { ...sessions };
  delete next[sessionId];
  return next;
}

export function withoutExpired(sessions: Sessions, cutoff: number): Sessions {
  return Object.fromEntries(Object.entries(sessions).filter(([, seen]) => seen >= cutoff));
}

export function oldestSession(sessions: Sessions): number | null {
  const seen = Object.values(sessions);
  return seen.length === 0 ? null : Math.min(...seen);
}

export function hasSession(sessions: Sessions, sessionId: string): boolean {
  return Object.hasOwn(sessions, sessionId);
}
