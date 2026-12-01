import { type PublicAgent, type RoomId, RoomIdSchema } from "@afteroffice/core";
import { oldestSession, withoutExpired } from "../../services/sessions";
import { type StoredAgent, StoredAgentSchema } from "./schema";

const AGENT_PREFIX = "agent:";
const ROOM_KEY = "roomId";

export type Owner = { key: string; stored: StoredAgent };

export class AgentStore {
  constructor(private readonly kv: SyncKvStorage) {}

  get(key: string): StoredAgent | null {
    const parsed = StoredAgentSchema.safeParse(this.kv.get(`${AGENT_PREFIX}${key}`));
    return parsed.success ? parsed.data : null;
  }

  private entries(): Owner[] {
    const result: Owner[] = [];
    for (const [key, value] of this.kv.list({ prefix: AGENT_PREFIX })) {
      const parsed = StoredAgentSchema.safeParse(value);
      if (parsed.success) {
        result.push({ key: key.slice(AGENT_PREFIX.length), stored: parsed.data });
      }
    }
    return result;
  }

  findBySession(sessionId: string): Owner | null {
    return this.entries().find((entry) => Object.hasOwn(entry.stored.sessions, sessionId)) ?? null;
  }

  findByOwner(tokenHash: string): Owner | null {
    return this.entries().find((entry) => entry.stored.owner === tokenHash) ?? null;
  }

  list(): PublicAgent[] {
    return this.entries().map((entry) => entry.stored.agent);
  }

  put(key: string, stored: StoredAgent): void {
    this.kv.put(`${AGENT_PREFIX}${key}`, stored);
  }

  remove(key: string): void {
    this.kv.delete(`${AGENT_PREFIX}${key}`);
  }

  removeExpired(cutoff: number): Owner[] {
    const gone: Owner[] = [];
    for (const entry of this.entries()) {
      const sessions = withoutExpired(entry.stored.sessions, cutoff);
      if (Object.keys(sessions).length === 0) {
        this.remove(entry.key);
        gone.push(entry);
      } else if (Object.keys(sessions).length !== Object.keys(entry.stored.sessions).length) {
        this.put(entry.key, { ...entry.stored, sessions });
      }
    }
    return gone;
  }

  count(): number {
    return this.entries().length;
  }

  oldestSeen(): number | null {
    const seen = this.entries()
      .map((entry) => oldestSession(entry.stored.sessions))
      .filter((value): value is number => value !== null);
    return seen.length === 0 ? null : Math.min(...seen);
  }

  rememberRoom(roomId: RoomId): void {
    this.kv.put(ROOM_KEY, roomId);
  }

  currentRoom(): RoomId | null {
    const parsed = RoomIdSchema.safeParse(this.kv.get(ROOM_KEY));
    return parsed.success ? parsed.data : null;
  }
}
