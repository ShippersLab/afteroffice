import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchFloors, fetchWhere, join as joinClub, sendEventAs } from "../../client/http-client";

let home: string;

beforeEach(async () => {
  home = await mkdtemp(join(tmpdir(), "ao-guard-"));
  process.env.AFTEROFFICE_HOME = home;
});

afterEach(async () => {
  vi.restoreAllMocks();
  await rm(home, { recursive: true, force: true });
  delete process.env.AFTEROFFICE_HOME;
  delete process.env.AFTEROFFICE_URL;
});

describe("insecure club urls", () => {
  it("refuses to join over plain http and writes no identity", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    process.env.AFTEROFFICE_URL = "http://example.com";
    const result = await joinClub();
    expect(result).toEqual({ ok: false, reason: "insecure-url", status: null });
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(await readdir(home)).toEqual([]);
  });

  it("never sends a token over plain http", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const result = await sendEventAs(
      { handle: "sleepy-otter-42", token: "0123456789abcdef", url: "http://192.168.0.5" },
      { type: "heartbeat", sessionId: "s".repeat(32) as never, roomId: "floor-1" },
    );
    expect(result).toEqual({ ok: false, reason: "insecure-url", status: null });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("refuses plain http for the floor and where reads", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(await fetchFloors("http://example.com")).toBeUndefined();
    expect(await fetchWhere("sleepy-otter-42", "http://example.com")).toBeUndefined();
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
