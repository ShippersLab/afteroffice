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
import { cacheHandle, clearAccountCache } from "../../services/account-cache";
import { hashToken } from "../../services/tokens";
import { executionCtx, makeWorld } from "../fixtures/club-world";

vi.stubGlobal("WebSocketRequestResponsePair", Object);

const TOKEN_A = "a".repeat(43);
const TOKEN_B = "b".repeat(43);
const TOKEN_C = "e".repeat(43);
const HANDLE_A = "sleepy-otter-42";
const HANDLE_B = "quiet-fox-7";
const S1 = "a1".repeat(10);
const S2 = "b2".repeat(10);
const S3 = "c3".repeat(10);
const UNKNOWN = "d4".repeat(10);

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
  it("answers 409 session_conflict when another handle enters with a taken session", async () => {
    const { env, messages, directory } = makeWorld();
    await enter(env, TOKEN_A, S1);
    messages.splice(0);

    const response = await enter(env, TOKEN_B, S1);
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: "session_conflict" });
    expect(messages).toEqual([]);
    expect(directory.summary().online).toBe(1);
    expect(directory.roomOf(await hashToken(TOKEN_B))).toBeNull();

    const heartbeat = await send(env, TOKEN_A, {
      type: "heartbeat",
      sessionId: S1,
      roomId: "floor-1",
    });
    expect(heartbeat.status).toBe(204);
  });

  it("lets the same handle re-enter a session and keeps the same room", async () => {
    const { env, directory } = makeWorld();
    expect(await (await enter(env, TOKEN_A, S1)).json()).toEqual({ roomId: "floor-1", vip: false });
    expect(await (await enter(env, TOKEN_A, S1)).json()).toEqual({ roomId: "floor-1", vip: false });
    expect(directory.summary().online).toBe(1);
  });

  it("refuses events for a session owned by another handle without changing its agent", async () => {
    const { env, messages } = makeWorld();
    await enter(env, TOKEN_A, S1);
    await enter(env, TOKEN_B, S3);
    messages.splice(0);

    const response = await send(env, TOKEN_B, {
      type: "waiting",
      sessionId: S1,
      roomId: "floor-1",
    });
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: "unknown_session" });
    expect(messages).toEqual([]);
  });

  it("refuses to move a session owned by another handle without changing its agent", async () => {
    const { env, directory } = makeWorld();
    await enter(env, TOKEN_A, S1);
    await enter(env, TOKEN_B, S3);

    const toOtherFloor = await move(env, TOKEN_B, S1, "floor-1", "floor-2");
    expect(toOtherFloor.status).toBe(409);
    expect(await toOtherFloor.json()).toEqual({ error: "unknown_session" });

    const toOwnFloor = await move(env, TOKEN_B, S1, "floor-1", "floor-1");
    expect(toOwnFloor.status).toBe(409);

    const summary = directory.summary();
    expect(summary.floors.map((floor) => [floor.roomId, floor.online])).toEqual([
      ["floor-1", 2],
      ["floor-2", 0],
      ["floor-3", 0],
    ]);
  });

  it("does not let another handle reuse a session after its agent left", async () => {
    const { env, directory } = makeWorld();
    await enter(env, TOKEN_A, S1);
    await send(env, TOKEN_A, { type: "leave", sessionId: S1, roomId: "floor-1" });
    expect(directory.summary().online).toBe(0);

    const intruder = await enter(env, TOKEN_B, S1);
    expect(intruder.status).toBe(409);
    expect(await intruder.json()).toEqual({ error: "session_conflict" });

    expect(await (await enter(env, TOKEN_A, S1)).json()).toEqual({ roomId: "floor-1", vip: false });
  });
  it("keeps session ownership across a rename", async () => {
    const { env, messages, directory } = makeWorld();
    await enter(env, TOKEN_A, S1);
    cacheHandle(await hashToken(TOKEN_A), "renamed-fox-1");
    messages.splice(0);

    const heartbeat = await send(env, TOKEN_A, {
      type: "heartbeat",
      sessionId: S1,
      roomId: "floor-1",
    });
    expect(heartbeat.status).toBe(204);

    expect(await (await enter(env, TOKEN_A, S2)).json()).toEqual({ roomId: "floor-1", vip: false });
    expect(messages).toContainEqual(
      expect.objectContaining({ type: "agent-renamed", handle: "renamed-fox-1" }),
    );
    expect(directory.summary().floors[0]?.online).toBe(1);

    const moved = await move(env, TOKEN_A, S1, "floor-1", "floor-2");
    expect(moved.status).toBe(204);

    const foreign = await enter(env, TOKEN_B, S1);
    expect(foreign.status).toBe(409);
    expect(await foreign.json()).toEqual({ error: "session_conflict" });
  });

  it("does not let a second token take a session by choosing the same handle name", async () => {
    const { env, messages, directory } = makeWorld();
    await enter(env, TOKEN_A, S1);
    cacheHandle(await hashToken(TOKEN_C), HANDLE_A);
    messages.splice(0);

    const entered = await enter(env, TOKEN_C, S1);
    expect(entered.status).toBe(409);
    expect(await entered.json()).toEqual({ error: "session_conflict" });

    const heartbeat = await send(env, TOKEN_C, {
      type: "heartbeat",
      sessionId: S1,
      roomId: "floor-1",
    });
    expect(heartbeat.status).toBe(409);
    expect(await heartbeat.json()).toEqual({ error: "unknown_session" });

    const relocated = await move(env, TOKEN_C, S1, "floor-1", "floor-2");
    expect(relocated.status).toBe(409);
    expect(await relocated.json()).toEqual({ error: "unknown_session" });

    expect(messages).toEqual([]);
    expect(directory.summary().floors.map((floor) => floor.online)).toEqual([1, 0, 0]);
  });
});
