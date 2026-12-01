import { mkdtemp, rm } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type ClubEvent, type SessionId } from "@afteroffice/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { join as joinClub } from "../../client/http-client";
import { deriveSessionId } from "../../session/session-id";
import { readSession, writeSession } from "../../session/session-store";
import { wanderSession } from "../../session/wander-session";
import { readIdentity } from "../../storage/identity-store";

const FLOORS = {
  online: 10,
  floors: [
    { roomId: "floor-1", online: 10, capacity: 80 },
    { roomId: "floor-2", online: 10, capacity: 80 },
  ],
};

let server: Server;
let home: string;
let events: ClubEvent[];
let moveStatus: number;
let sessionId: SessionId;
const always = () => 0;

beforeEach(async () => {
  events = [];
  moveStatus = 204;
  home = await mkdtemp(join(tmpdir(), "ao-wander-"));
  process.env.AFTEROFFICE_HOME = home;
  server = createServer((req, res) => {
    if (req.method === "GET" && req.url === "/v1/floors") {
      res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(FLOORS));
      return;
    }
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => chunks.push(chunk));
    req.on("end", () => {
      const body: unknown = JSON.parse(Buffer.concat(chunks).toString("utf8") || "null");
      if (req.url === "/v1/join") {
        res.writeHead(201, { "content-type": "application/json" });
        res.end(JSON.stringify({ handle: "sleepy-otter-42", token: "t".repeat(32) }));
        return;
      }
      events.push(body as ClubEvent);
      res.writeHead(moveStatus).end();
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  process.env.AFTEROFFICE_URL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  await joinClub();
  sessionId = deriveSessionId("wander");
  await writeSession(sessionId, { roomId: "floor-1", lastHeartbeat: Date.now() });
});

afterEach(async () => {
  await new Promise((resolve) => server.close(resolve));
  await rm(home, { recursive: true, force: true });
  delete process.env.AFTEROFFICE_HOME;
  delete process.env.AFTEROFFICE_URL;
});

describe("wanderSession", () => {
  it("moves the session to the new floor on success", async () => {
    const identity = await readIdentity();
    if (identity === undefined) {
      throw new Error("identity missing");
    }
    await wanderSession(identity, sessionId, always);
    expect(events).toEqual([{ type: "move", sessionId, roomId: "floor-1", to: "floor-2" }]);
    expect((await readSession(sessionId))?.roomId).toBe("floor-2");
  });

  it("keeps the old floor when the move is refused", async () => {
    const identity = await readIdentity();
    if (identity === undefined) {
      throw new Error("identity missing");
    }
    moveStatus = 409;
    await wanderSession(identity, sessionId, always);
    expect(events).toHaveLength(1);
    expect((await readSession(sessionId))?.roomId).toBe("floor-1");
  });

  it("does nothing when the roll misses", async () => {
    const identity = await readIdentity();
    if (identity === undefined) {
      throw new Error("identity missing");
    }
    await wanderSession(identity, sessionId, () => 0.9);
    expect(events).toHaveLength(0);
    expect((await readSession(sessionId))?.roomId).toBe("floor-1");
  });
});
