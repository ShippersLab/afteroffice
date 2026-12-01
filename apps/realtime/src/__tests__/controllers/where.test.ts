import { describe, expect, it, vi } from "vitest";
import { app } from "../../app";
import type { Env } from "../../configuration/env";

function makeEnv(roomOf: (handle: string) => string | null, limit = true) {
  const limiter = {
    limit: vi.fn<() => Promise<{ success: boolean }>>().mockResolvedValue({ success: limit }),
  };
  return {
    JOIN_LIMITER: limiter,
    EVENTS_LIMITER: limiter,
    LIVE_LIMITER: limiter,
    DIRECTORY: {
      getByName: () => ({ roomOfHandle: roomOf }),
    },
  } as unknown as Env;
}

const executionCtx = {
  waitUntil: () => undefined,
  passThroughOnException: () => undefined,
};

function get(env: Env, path: string) {
  return app.request(path, {}, env, executionCtx as never);
}

describe("where", () => {
  it("returns the floor of a handle with CORS", async () => {
    const env = makeEnv((handle) => (handle === "sleepy-otter-42" ? "floor-2" : null));
    const response = await get(env, "/v1/where/sleepy-otter-42");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ handle: "sleepy-otter-42", roomId: "floor-2" });
    expect(response.headers.get("access-control-allow-origin")).toBe("*");
  });

  it("returns 404 when the handle is not in the club", async () => {
    const response = await get(
      makeEnv(() => null),
      "/v1/where/sleepy-otter-42",
    );
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "unknown_handle" });
  });

  it("returns 400 for an invalid handle", async () => {
    const response = await get(
      makeEnv(() => null),
      "/v1/where/Not_A_Handle",
    );
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "invalid_handle" });
  });

  it("rate limits by IP", async () => {
    const response = await get(
      makeEnv(() => "floor-1", false),
      "/v1/where/sleepy-otter-42",
    );
    expect(response.status).toBe(429);
  });
});
