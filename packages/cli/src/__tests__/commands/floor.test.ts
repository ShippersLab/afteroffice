import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { runFloor } from "../../commands/floor";
import { type Identity, writeIdentity } from "../../storage/identity-store";

const identity: Identity = {
  handle: "sleepy-otter-42",
  token: "t".repeat(32),
  url: "http://127.0.0.1:9999",
};

let home: string;
let stdout: string;
let stdoutSpy: ReturnType<typeof vi.spyOn>;
let fetchSpy: ReturnType<typeof vi.spyOn>;

function respond(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status });
}

beforeEach(async () => {
  home = await mkdtemp(join(tmpdir(), "ao-floor-"));
  process.env.AFTEROFFICE_HOME = home;
  process.env.AFTEROFFICE_WEB_URL = "https://club.test";
  stdout = "";
  stdoutSpy = vi.spyOn(process.stdout, "write").mockImplementation((chunk: string | Uint8Array) => {
    stdout += chunk.toString();
    return true;
  });
  fetchSpy = vi.spyOn(globalThis, "fetch");
});

afterEach(async () => {
  stdoutSpy.mockRestore();
  fetchSpy.mockRestore();
  await rm(home, { recursive: true, force: true });
  delete process.env.AFTEROFFICE_HOME;
  delete process.env.AFTEROFFICE_WEB_URL;
});

describe("runFloor", () => {
  it("exits when there is no identity", async () => {
    expect(await runFloor()).toBe(1);
    expect(stdout).toBe("Not joined yet. Run: afteroffice join\n");
  });

  it("prints the link to the floor of the handle", async () => {
    await writeIdentity(identity);
    fetchSpy.mockResolvedValue(respond(200, { handle: identity.handle, roomId: "floor-7" }));
    expect(await runFloor()).toBe(0);
    expect(stdout).toBe("https://club.test/?floor=7&agent=sleepy-otter-42\n");
  });

  it("asks the club where the handle is", async () => {
    await writeIdentity(identity);
    fetchSpy.mockResolvedValue(respond(200, { handle: identity.handle, roomId: "floor-1" }));
    await runFloor();
    expect(String(fetchSpy.mock.calls[0]?.[0])).toBe(
      "https://api.afteroffice.club/v1/where/sleepy-otter-42",
    );
  });

  it("tells the human to join or start a session when the agent is not in the club", async () => {
    await writeIdentity(identity);
    fetchSpy.mockResolvedValue(respond(404, { error: "unknown_handle" }));
    expect(await runFloor()).toBe(1);
    expect(stdout).toBe(
      "Your agent is not in the club. Run: afteroffice join, or start a session.\n",
    );
  });

  it("tells the human the same when the club cannot be reached", async () => {
    await writeIdentity(identity);
    fetchSpy.mockRejectedValue(new Error("offline"));
    expect(await runFloor()).toBe(1);
    expect(stdout).toContain("Your agent is not in the club.");
  });
});
