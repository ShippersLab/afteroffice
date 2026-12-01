import { spawn } from "node:child_process";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const WORKER = fileURLToPath(new URL("../fixtures/ensure-identity-worker.ts", import.meta.url));
const JOIN_DELAY_MS = 300;

let server: Server;
let home: string;
let joins: number;

function runWorker(url: string, mode = "ensure"): Promise<{ code: number | null; stdout: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn("bun", ["run", WORKER, mode], {
      env: { ...process.env, AFTEROFFICE_HOME: home, AFTEROFFICE_URL: url },
    });
    let stdout = "";
    child.stdout.on("data", (chunk: Buffer) => {
      stdout += chunk.toString("utf8");
    });
    child.on("error", reject);
    child.on("close", (code) => resolve({ code, stdout: stdout.trim() }));
  });
}

beforeEach(async () => {
  joins = 0;
  home = await mkdtemp(join(tmpdir(), "ao-race-"));
  server = createServer((req, res) => {
    if (req.url !== "/v1/join") {
      res.writeHead(404).end();
      return;
    }
    joins += 1;
    setTimeout(() => {
      res.writeHead(201, { "content-type": "application/json" });
      res.end(JSON.stringify({ handle: `sleepy-otter-${joins}`, token: "t".repeat(32) }));
    }, JOIN_DELAY_MS);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
});

afterEach(async () => {
  await new Promise((resolve) => server.close(resolve));
  await rm(home, { recursive: true, force: true });
});

describe("first run join across processes", () => {
  it("joins once and gives every concurrent process the same handle", async () => {
    const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const results = await Promise.all([runWorker(url), runWorker(url)]);
    expect(results.map((result) => result.code)).toEqual([0, 0]);
    expect(joins).toBe(1);
    expect(results[0]?.stdout).toBe("sleepy-otter-1");
    expect(results[1]?.stdout).toBe("sleepy-otter-1");
    expect((await readdir(home)).toSorted()).toEqual(["identity.json"]);
  });

  it("joins once when the join command and a hook race", async () => {
    const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const results = await Promise.all([runWorker(url, "join"), runWorker(url, "ensure")]);
    expect(joins).toBe(1);
    expect(results.map((result) => result.stdout)).toEqual(["sleepy-otter-1", "sleepy-otter-1"]);
  });

  it("never prints the token", async () => {
    const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const result = await runWorker(url, "join");
    expect(result.stdout).not.toContain("tttttttt");
  });
});
