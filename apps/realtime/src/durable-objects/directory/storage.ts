import { floorNumber, HandleSchema, type RoomId, RoomIdSchema } from "@afteroffice/core";
import { z } from "zod";
import type { FloorCount } from "../../services/floors";
import { type AttemptState, AttemptStateSchema } from "../../services/vip";

const FLOOR_PREFIX = "floor:";

const CountSchema = z.number().int().nonnegative();

export class FloorCounts {
  constructor(private readonly kv: SyncKvStorage) {}

  list(): FloorCount[] {
    const result: FloorCount[] = [];
    for (const [key, value] of this.kv.list({ prefix: FLOOR_PREFIX })) {
      const count = CountSchema.safeParse(value);
      if (count.success) {
        result.push({
          floor: Number(key.slice(FLOOR_PREFIX.length)),
          count: count.data,
        });
      }
    }
    return result;
  }

  set(floor: number, count: number): void {
    this.kv.put(`${FLOOR_PREFIX}${floor}`, count);
  }

  increment(floor: number): void {
    const current = CountSchema.safeParse(this.kv.get(`${FLOOR_PREFIX}${floor}`));
    this.set(floor, (current.success ? current.data : 0) + 1);
  }

  setForRoom(roomId: RoomId, count: number): void {
    this.set(floorNumber(roomId), count);
  }
}

export const TokenPlacementSchema = z.object({
  roomId: RoomIdSchema,
  handle: HandleSchema,
  vip: z.boolean().default(false),
});

export type TokenPlacement = z.infer<typeof TokenPlacementSchema>;

const TOKEN_PREFIX = "token:";

export class TokenRooms {
  constructor(private readonly kv: SyncKvStorage) {}

  get(tokenHash: string): TokenPlacement | null {
    const parsed = TokenPlacementSchema.safeParse(this.kv.get(`${TOKEN_PREFIX}${tokenHash}`));
    return parsed.success ? parsed.data : null;
  }

  set(tokenHash: string, placement: TokenPlacement): void {
    this.kv.put(`${TOKEN_PREFIX}${tokenHash}`, placement);
  }

  list(): TokenPlacement[] {
    const result: TokenPlacement[] = [];
    for (const [, value] of this.kv.list({ prefix: TOKEN_PREFIX })) {
      const parsed = TokenPlacementSchema.safeParse(value);
      if (parsed.success) {
        result.push(parsed.data);
      }
    }
    return result;
  }

  release(tokenHash: string): void {
    this.kv.delete(`${TOKEN_PREFIX}${tokenHash}`);
  }
}

const HANDLE_PREFIX = "handle:";

export class HandleRooms {
  constructor(private readonly kv: SyncKvStorage) {}

  get(handle: string): RoomId | null {
    const parsed = RoomIdSchema.safeParse(this.kv.get(`${HANDLE_PREFIX}${handle}`));
    return parsed.success ? parsed.data : null;
  }

  set(handle: string, roomId: RoomId): void {
    this.kv.put(`${HANDLE_PREFIX}${handle}`, roomId);
  }

  release(handle: string): void {
    this.kv.delete(`${HANDLE_PREFIX}${handle}`);
  }
}

const SESSION_PREFIX = "session:";

export class SessionOwners {
  constructor(private readonly kv: SyncKvStorage) {}

  get(sessionId: string): string | null {
    const parsed = z
      .string()
      .min(1)
      .safeParse(this.kv.get(`${SESSION_PREFIX}${sessionId}`));
    return parsed.success ? parsed.data : null;
  }

  set(sessionId: string, tokenHash: string): void {
    this.kv.put(`${SESSION_PREFIX}${sessionId}`, tokenHash);
  }

  release(sessionId: string): void {
    this.kv.delete(`${SESSION_PREFIX}${sessionId}`);
  }
}

const VIP_PREFIX = "vip:";

const ATTEMPT_PREFIX = "vip-attempts:";

export class VipGrants {
  constructor(private readonly kv: SyncKvStorage) {}

  has(tokenHash: string): boolean {
    return this.kv.get(`${VIP_PREFIX}${tokenHash}`) === true;
  }

  grant(tokenHash: string): void {
    this.kv.put(`${VIP_PREFIX}${tokenHash}`, true);
    this.kv.delete(`${ATTEMPT_PREFIX}${tokenHash}`);
  }

  attempts(tokenHash: string): AttemptState | null {
    const parsed = AttemptStateSchema.safeParse(this.kv.get(`${ATTEMPT_PREFIX}${tokenHash}`));
    return parsed.success ? parsed.data : null;
  }

  setAttempts(tokenHash: string, state: AttemptState): void {
    this.kv.put(`${ATTEMPT_PREFIX}${tokenHash}`, state);
  }
}
