import { type PublicAgent, type RoomId, RoomIdSchema } from "@afteroffice/core";
import { oldestSession, withoutExpired } from "../../services/sessions";
import { type StoredAgent, StoredAgentSchema } from "./schema";

const AGENT_PREFIX = "agent:";
const ROOM_KEY = "roomId";

export type Owner = { handle: string; stored: StoredAgent };

export class AgentStore {
  constructor(private readonly kv: SyncKvStorage) {}

  get(handle: string): StoredAgent | null {
    const parsed = StoredAgentSchema.safeParse(this.kv.get(`${AGENT_PREFIX}${handle}`));
    return parsed.success ? parsed.data : null;
  }

  private entries(): Owner[] {
    const result: Owner[] = [];
    for (const [key, value] of this.kv.list({ prefix: AGENT_PREFIX })) {
      const parsed = StoredAgentSchema.safeParse(value);
      if (parsed.success) {
        result.push({
          handle: key.slice(AGENT_PREFIX.length),
          stored: parsed.data,
        });
      }
    }
    return result;
  }

  findBySession(sessionId: string): Owner | null {
    return this.entries().find((entry) => Object.hasOwn(entry.stored.sessions, sessionId)) ?? null;
  }

  list(): PublicAgent[] {
    return this.entries().map((entry) => entry.stored.agent);
  }

  put(handle: string, stored: StoredAgent): void {
    this.kv.put(`${AGENT_PREFIX}${handle}`, stored);
  }

  remove(handle: string): void {
    this.kv.delete(`${AGENT_PREFIX}${handle}`);
  }

  removeExpired(cutoff: number): Owner[] {
    const gone: Owner[] = [];
    for (const entry of this.entries()) {
      const sessions = withoutExpired(entry.stored.sessions, cutoff);
      if (Object.keys(sessions).length === 0) {
        this.remove(entry.handle);
        gone.push(entry);
      } else if (Object.keys(sessions).length !== Object.keys(entry.stored.sessions).length) {
        this.put(entry.handle, { ...entry.stored, sessions });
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
