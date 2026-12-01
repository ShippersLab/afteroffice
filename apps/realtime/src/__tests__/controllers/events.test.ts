import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("cloudflare:workers", () => ({
  DurableObject: class {
    ctx: unknown;
    env: unknown;
    constructor(ctx: unknown, env: unknown) {
      this.ctx = ctx;
      this.env = env;
    }
  },
}));

import { app } from "../../app";
import { DIRECTORY_NAME } from "../../configuration/constants";
import type { Env } from "../../configuration/env";
import { Directory } from "../../durable-objects/directory/directory";
import { Floor } from "../../durable-objects/floor/floor";
import { cacheHandle, clearAccountCache } from "../../services/account-cache";
import { hashToken } from "../../services/tokens";

vi.stubGlobal("WebSocketRequestResponsePair", Object);

type Message = {
  type: string;
  id?: string;
  online?: number;
  agent?: { id: string; handle: string; agent: string; state: string; vip: boolean };
};

class MemoryKv implements SyncKvStorage {
  private readonly data = new Map<string, unknown>();
  get<T = unknown>(key: string): T | undefined {
    return this.data.get(key) as T | undefined;
  }
  list<T = unknown>(options?: SyncKvListOptions): Iterable<[string, T]> {
    const prefix = options?.prefix ?? "";
    return [...this.data.entries()].filter(([key]) => key.startsWith(prefix)) as [string, T][];
  }
  put<T>(key: string, value: T): void {
    this.data.set(key, value);
  }
  delete(key: string): boolean {
    return this.data.delete(key);
  }
}

function namespace<T>(make: (name: string) => T) {
  const instances = new Map<string, T>();
  return {
    getByName(name: string): T {
      const existing = instances.get(name);
      if (existing !== undefined) {
        return existing;
      }
      const created = make(name);
      instances.set(name, created);
      return created;
    },
  };
}

const TOKEN_A = "a".repeat(43);
const TOKEN_B = "b".repeat(43);
const HANDLE_A = "sleepy-otter-42";
const HANDLE_B = "quiet-fox-7";
const S1 = "a1".repeat(10);
const S2 = "b2".repeat(10);
const S3 = "c3".repeat(10);
const UNKNOWN = "d4".repeat(10);

function makeWorld() {
  const messages: Message[] = [];
  const socket = {
    send: (payload: string) => messages.push(JSON.parse(payload) as Message),
    close: () => undefined,
  };
  const state = () =>
    ({
      storage: {
        kv: new MemoryKv(),
        getAlarm: async () => null,
        setAlarm: async () => undefined,
      },
      getWebSockets: () => [socket],
      setWebSocketAutoResponse: () => undefined,
    }) as never;

  const directory = namespace(() => new Directory(state(), {} as never));
  const floors = namespace(() => new Floor(state(), { DIRECTORY: directory } as never));

  const env = {
    HYPERDRIVE: { connectionString: "postgresql://x:x@127.0.0.1:1/x" },
    EVENTS_LIMITER: { limit: async () => ({ success: true }) },
    DIRECTORY: directory,
    FLOOR: floors,
  } as unknown as Env;

  return { env, messages, directory: directory.getByName(DIRECTORY_NAME) };
}

const executionCtx = {
  waitUntil: () => undefined,
  passThroughOnException: () => undefined,
};

function send(env: Env, token: string, body: Record<string, unknown>) {
  return app.request(
    "/v1/events",
    {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    },
    env,
    executionCtx as never,
  );
}

function enter(env: Env, token: string, sessionId: string) {
  return send(env, token, { type: "enter", sessionId, agent: "opencode" });
}

function move(env: Env, token: string, sessionId: string, roomId: string, to: string) {
  return send(env, token, { type: "move", sessionId, roomId, to });
}

describe("events controller", () => {
  beforeEach(async () => {
    clearAccountCache();
    cacheHandle(await hashToken(TOKEN_A), HANDLE_A);
    cacheHandle(await hashToken(TOKEN_B), HANDLE_B);
  });

  it("starts every new agent on the lowest floor", async () => {
    const { env, directory } = makeWorld();
    expect(await (await enter(env, TOKEN_A, S1)).json()).toEqual({ roomId: "floor-1", vip: false });
    expect(await (await enter(env, TOKEN_B, S3)).json()).toEqual({ roomId: "floor-1", vip: false });
    expect(directory.summary().floors[0]?.online).toBe(2);
  });

  it("answers 204 when moving to the floor the session is on", async () => {
    const { env, directory } = makeWorld();
    await enter(env, TOKEN_A, S1);
    const response = await move(env, TOKEN_A, S1, "floor-1", "floor-1");
    expect(response.status).toBe(204);
    expect(directory.summary().floors[0]?.online).toBe(1);
  });

  it("answers 404 for a floor that does not exist", async () => {
    const { env } = makeWorld();
    await enter(env, TOKEN_A, S1);
    const response = await move(env, TOKEN_A, S1, "floor-1", "floor-9");
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "unknown_room" });
  });

  it("answers 409 when the target floor is full", async () => {
    const { env, directory } = makeWorld();
    await enter(env, TOKEN_A, S1);
    directory.report("floor-2", 80);
    const response = await move(env, TOKEN_A, S1, "floor-1", "floor-2");
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: "floor_full" });
  });

  it("moves every session of the handle and keeps counts right", async () => {
    const { env, directory } = makeWorld();
    await enter(env, TOKEN_A, S1);
    await enter(env, TOKEN_A, S2);
    await enter(env, TOKEN_B, S3);

    const response = await move(env, TOKEN_A, S1, "floor-1", "floor-2");
    expect(response.status).toBe(204);

    const summary = directory.summary();
    expect(summary.online).toBe(2);
    expect(summary.floors.map((floor) => [floor.roomId, floor.online])).toEqual([
      ["floor-1", 1],
      ["floor-2", 1],
      ["floor-3", 0],
    ]);
  });

  it("broadcasts agent-left on the old floor and agent-entered with the same agent", async () => {
    const { env, messages } = makeWorld();
    await enter(env, TOKEN_A, S1);
    const entered = messages.find((message) => message.type === "agent-entered");
    const agentId = entered?.agent?.id;
    messages.splice(0);

    await move(env, TOKEN_A, S1, "floor-1", "floor-2");

    const types = messages.map((message) => message.type);
    expect(types.indexOf("agent-left")).toBeLessThan(types.indexOf("agent-entered"));
    expect(messages).toContainEqual({ type: "agent-left", id: agentId });
    expect(messages).toContainEqual({
      type: "agent-entered",
      agent: { id: agentId, handle: HANDLE_A, agent: "opencode", state: "at-the-bar", vip: false },
    });
  });

  it("applies a stale session event on the new floor", async () => {
    const { env, directory } = makeWorld();
    await enter(env, TOKEN_A, S1);
    await enter(env, TOKEN_A, S2);
    await move(env, TOKEN_A, S1, "floor-1", "floor-2");

    const stale = await send(env, TOKEN_A, {
      type: "heartbeat",
      sessionId: S2,
      roomId: "floor-1",
    });
    expect(stale.status).toBe(204);
    expect(directory.summary().floors[1]?.online).toBe(1);

    const unknown = await send(env, TOKEN_A, {
      type: "heartbeat",
      sessionId: UNKNOWN,
      roomId: "floor-1",
    });
    expect(unknown.status).toBe(409);
  });
});
