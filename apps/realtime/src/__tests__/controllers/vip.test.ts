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
import type { Env } from "../../configuration/env";
import type { AgentStore } from "../../durable-objects/floor/storage";
import { cacheHandle, clearAccountCache } from "../../services/account-cache";
import { hashToken } from "../../services/tokens";
import { executionCtx, makeWorld } from "../fixtures/club-world";

vi.stubGlobal("WebSocketRequestResponsePair", Object);

const CODE = "friends-only-code-2026";
const WRONG_CODE = "not-the-right-code-000";
const TOKEN_A = "a".repeat(43);
const TOKEN_B = "b".repeat(43);
const S1 = "a1".repeat(10);
const S3 = "c3".repeat(10);

function tokenFor(index: number): string {
  return String(index).padStart(2, "0").repeat(22).slice(0, 43);
}

function sessionFor(index: number): string {
  return index.toString(16).padStart(2, "0").repeat(10);
}

function redeem(env: Env, token: string, code: string) {
  return app.request(
    "/v1/vip/redeem",
    {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify({ code }),
    },
    env,
    executionCtx as never,
  );
}

function enter(env: Env, token: string, sessionId: string) {
  return app.request(
    "/v1/events",
    {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify({ type: "enter", sessionId, agent: "opencode" }),
    },
    env,
    executionCtx as never,
  );
}

async function hashOf(code: string): Promise<string> {
  return hashToken(code);
}

describe("vip redeem", () => {
  beforeEach(async () => {
    clearAccountCache();
    cacheHandle(await hashToken(TOKEN_A), "sleepy-otter-42");
    cacheHandle(await hashToken(TOKEN_B), "quiet-fox-7");
  });

  it("grants VIP on the right code and a later enter gets a VIP spot", async () => {
    const { env } = makeWorld(await hashOf(CODE));
    const granted = await redeem(env, TOKEN_B, CODE);
    expect(granted.status).toBe(200);
    expect(await granted.json()).toEqual({ vip: true });

    const entered = await enter(env, TOKEN_B, S3);
    expect(await entered.json()).toEqual({ roomId: "floor-1", vip: true });
  });

  it("answers 200 again for a handle that is already VIP", async () => {
    const { env } = makeWorld(await hashOf(CODE));
    await redeem(env, TOKEN_B, CODE);
    const again = await redeem(env, TOKEN_B, CODE);
    expect(again.status).toBe(200);
    expect(await again.json()).toEqual({ vip: true });
  });

  it("refuses a wrong code with no hint and grants nothing", async () => {
    const { env } = makeWorld(await hashOf(CODE));
    const response = await redeem(env, TOKEN_A, WRONG_CODE);
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: "invalid_code" });

    expect(await (await enter(env, TOKEN_A, S1)).json()).toEqual({
      roomId: "floor-1",
      vip: false,
    });
  });

  it("locks the token after 10 failed attempts in the window", async () => {
    const { env } = makeWorld(await hashOf(CODE));
    for (let attempt = 0; attempt < 10; attempt += 1) {
      expect((await redeem(env, TOKEN_A, WRONG_CODE)).status).toBe(403);
    }
    const locked = await redeem(env, TOKEN_A, CODE);
    expect(locked.status).toBe(429);
    expect(await locked.json()).toEqual({ error: "too_many_attempts" });
  });

  it("answers 503 and grants nothing when no invite hash is configured", async () => {
    const { env } = makeWorld();
    const response = await redeem(env, TOKEN_A, CODE);
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "vip_unavailable" });
    expect(await (await enter(env, TOKEN_A, S1)).json()).toEqual({
      roomId: "floor-1",
      vip: false,
    });
  });

  it("rejects requests without a token", async () => {
    const { env } = makeWorld(await hashOf(CODE));
    const response = await app.request(
      "/v1/vip/redeem",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code: CODE }),
      },
      env,
      executionCtx as never,
    );
    expect(response.status).toBe(401);
  });

  it("rejects codes outside the length bounds and unknown fields", async () => {
    const { env } = makeWorld(await hashOf(CODE));
    expect((await redeem(env, TOKEN_A, "short")).status).toBe(400);
    const extra = await app.request(
      "/v1/vip/redeem",
      {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${TOKEN_A}` },
        body: JSON.stringify({ code: CODE, handle: "x" }),
      },
      env,
      executionCtx as never,
    );
    expect(extra.status).toBe(400);
  });
});

describe("vip floors", () => {
  beforeEach(async () => {
    clearAccountCache();
    cacheHandle(await hashToken(TOKEN_A), "sleepy-otter-42");
  });

  it("never gives a VIP spot to a token that did not redeem", async () => {
    const { env, directory } = makeWorld(await hashOf(CODE));
    for (let index = 1; index <= 3; index += 1) {
      const token = tokenFor(index);
      cacheHandle(await hashToken(token), `quiet-fox-${index}`);
      expect(await (await enter(env, token, sessionFor(index))).json()).toEqual({
        roomId: "floor-1",
        vip: false,
      });
    }
    expect(directory.summary().online).toBe(3);
  });

  it("fills a floor with 10 VIP spots and sends the next VIP agent to the next floor", async () => {
    const { env } = makeWorld(await hashOf(CODE));
    const results: { roomId: string; vip: boolean }[] = [];
    for (let index = 1; index <= 11; index += 1) {
      const token = tokenFor(index);
      cacheHandle(await hashToken(token), `quiet-fox-${index}`);
      await redeem(env, token, CODE);
      results.push(await (await enter(env, token, sessionFor(index))).json());
    }

    expect(results.slice(0, 10).every((entry) => entry.roomId === "floor-1" && entry.vip)).toBe(
      true,
    );
    expect(results[10]).toEqual({ roomId: "floor-2", vip: true });
  });

  it("keeps a non-VIP agent on the floor when VIP spots are full", async () => {
    const { env } = makeWorld(await hashOf(CODE));
    for (let index = 1; index <= 10; index += 1) {
      const token = tokenFor(index);
      cacheHandle(await hashToken(token), `quiet-fox-${index}`);
      await redeem(env, token, CODE);
      await enter(env, token, sessionFor(index));
    }
    expect(await (await enter(env, TOKEN_A, S1)).json()).toEqual({
      roomId: "floor-1",
      vip: false,
    });
  });

  it("refuses a move of a VIP agent to a floor with no free VIP spot", async () => {
    const { env } = makeWorld(await hashOf(CODE));
    for (let index = 1; index <= 11; index += 1) {
      const token = tokenFor(index);
      cacheHandle(await hashToken(token), `quiet-fox-${index}`);
      await redeem(env, token, CODE);
      await enter(env, token, sessionFor(index));
    }

    const response = await app.request(
      "/v1/events",
      {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${tokenFor(11)}` },
        body: JSON.stringify({
          type: "move",
          sessionId: sessionFor(11),
          roomId: "floor-2",
          to: "floor-1",
        }),
      },
      env,
      executionCtx as never,
    );
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: "floor_full" });
  });
});

describe("vip redeem on a live agent", () => {
  beforeEach(async () => {
    clearAccountCache();
    cacheHandle(await hashToken(TOKEN_A), "sleepy-otter-42");
  });

  it("marks the live agent VIP in the floor snapshot and broadcasts agent-vip", async () => {
    const { env, messages } = makeWorld(await hashOf(CODE));
    await enter(env, TOKEN_A, S1);
    const entered = messages.find((message) => message.type === "agent-entered");
    const response = await redeem(env, TOKEN_A, CODE);

    expect(response.status).toBe(200);
    expect(messages).toContainEqual({ type: "agent-vip", id: entered?.agent?.id, vip: true });
    const snapshot = (
      env.FLOOR.getByName("floor-1") as unknown as { store: AgentStore }
    ).store.list();
    expect(snapshot).toEqual([expect.objectContaining({ handle: "sleepy-otter-42", vip: true })]);
    expect(await (await enter(env, TOKEN_A, S1)).json()).toEqual({ roomId: "floor-1", vip: true });
  });

  it("moves the live agent to a floor with a free VIP spot when its floor VIP spots are full", async () => {
    const { env, messages } = makeWorld(await hashOf(CODE));
    for (let index = 1; index <= 10; index += 1) {
      const token = tokenFor(index);
      cacheHandle(await hashToken(token), `quiet-fox-${index}`);
      await redeem(env, token, CODE);
      await enter(env, token, sessionFor(index));
    }
    await enter(env, TOKEN_A, S1);

    expect((await redeem(env, TOKEN_A, CODE)).status).toBe(200);
    expect(messages).toContainEqual(expect.objectContaining({ type: "agent-left" }));
    expect(await (await enter(env, TOKEN_A, S1)).json()).toEqual({ roomId: "floor-2", vip: true });
  });

  it("keeps the live agent on its floor when that floor has a free VIP spot", async () => {
    const { env } = makeWorld(await hashOf(CODE));
    await enter(env, TOKEN_A, S1);
    await redeem(env, TOKEN_A, CODE);
    expect(await (await enter(env, TOKEN_A, S1)).json()).toEqual({ roomId: "floor-1", vip: true });
  });

  it("leaves an agent that has no session alone", async () => {
    const { env, messages } = makeWorld(await hashOf(CODE));
    await enter(env, TOKEN_A, S1);
    await app.request(
      "/v1/events",
      {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${TOKEN_A}` },
        body: JSON.stringify({ type: "leave", sessionId: S1, roomId: "floor-1" }),
      },
      env,
      executionCtx as never,
    );
    const before = messages.length;
    expect((await redeem(env, TOKEN_A, CODE)).status).toBe(200);
    expect(messages.slice(before)).toEqual([]);
  });

  it("changes nothing for a wrong code", async () => {
    const { env, messages } = makeWorld(await hashOf(CODE));
    await enter(env, TOKEN_A, S1);
    const before = messages.length;
    expect((await redeem(env, TOKEN_A, WRONG_CODE)).status).toBe(403);
    expect(messages.slice(before)).toEqual([]);
    expect(await (await enter(env, TOKEN_A, S1)).json()).toEqual({ roomId: "floor-1", vip: false });
  });
});
