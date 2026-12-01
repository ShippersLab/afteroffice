import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { fetchFloors } from "../../client/http-client";

let server: Server;
let url: string;
let status: number;
let body: string;

beforeEach(async () => {
  status = 200;
  body = JSON.stringify({
    online: 3,
    floors: [{ roomId: "floor-1", online: 3, capacity: 80 }],
  });
  server = createServer((req, res) => {
    res
      .writeHead(status, { "content-type": "application/json" })
      .end(req.url === "/v1/floors" ? body : "{}");
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterEach(async () => {
  await new Promise((resolve) => server.close(resolve));
});

describe("fetchFloors", () => {
  it("returns the parsed floors", async () => {
    expect(await fetchFloors(url)).toEqual({
      online: 3,
      floors: [{ roomId: "floor-1", online: 3, capacity: 80 }],
    });
  });

  it("returns undefined on http errors and invalid bodies", async () => {
    status = 500;
    expect(await fetchFloors(url)).toBeUndefined();
    status = 200;
    body = "{}";
    expect(await fetchFloors(url)).toBeUndefined();
  });

  it("returns undefined when the club is unreachable", async () => {
    await new Promise((resolve) => server.close(resolve));
    expect(await fetchFloors(url)).toBeUndefined();
    server = createServer();
  });
});
