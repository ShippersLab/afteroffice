import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { runVip } from "../../commands/vip";
import { type Identity, writeIdentity } from "../../storage/identity-store";

const CODE = "friends-only-code-2026";

const identity: Identity = {
  handle: "sleepy-otter-42",
  token: "t".repeat(43),
  url: "http://127.0.0.1:9999",
};

let home: string;
let stdout: string;
let stderr: string;
let stdoutSpy: ReturnType<typeof vi.spyOn>;
let stderrSpy: ReturnType<typeof vi.spyOn>;

beforeEach(async () => {
  home = await mkdtemp(join(tmpdir(), "ao-vip-"));
  process.env.AFTEROFFICE_HOME = home;
  stdout = "";
  stderr = "";
  stdoutSpy = vi.spyOn(process.stdout, "write").mockImplementation((chunk: string | Uint8Array) => {
    stdout += chunk.toString();
    return true;
  });
  stderrSpy = vi.spyOn(process.stderr, "write").mockImplementation((chunk: string | Uint8Array) => {
    stderr += chunk.toString();
    return true;
  });
});

afterEach(async () => {
  stdoutSpy.mockRestore();
  stderrSpy.mockRestore();
  vi.unstubAllGlobals();
  await rm(home, { recursive: true, force: true });
  delete process.env.AFTEROFFICE_HOME;
});

function stubReply(status: number, body: unknown) {
  const requests: { url: string; init: RequestInit | undefined }[] = [];
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    requests.push({ url, init });
    return new Response(JSON.stringify(body), {
      status,
      headers: { "content-type": "application/json" },
    });
  });
  return requests;
}

describe("runVip", () => {
  it("refuses to run without an identity", async () => {
    const requests = stubReply(200, { vip: true });
    expect(await runVip([CODE])).toBe(1);
    expect(stdout).toBe("Not joined yet. Run: afteroffice join\n");
    expect(requests).toEqual([]);
  });

  it("asks for a code", async () => {
    await writeIdentity(identity);
    expect(await runVip([])).toBe(1);
    expect(stdout).toBe("Usage: afteroffice vip <code>\n");
  });

  it("posts the code with the stored token and confirms", async () => {
    await writeIdentity(identity);
    const requests = stubReply(200, { vip: true });
    expect(await runVip([CODE])).toBe(0);
    expect(requests[0]?.url).toBe("http://127.0.0.1:9999/v1/vip/redeem");
    expect(requests[0]?.init?.headers).toEqual({
      "content-type": "application/json",
      authorization: `Bearer ${identity.token}`,
    });
    expect(requests[0]?.init?.body).toBe(JSON.stringify({ code: CODE }));
    expect(stdout).toBe("VIP unlocked for sleepy-otter-42.\n");
    expect(stdout).not.toContain(CODE);
  });

  it("explains a wrong code in plain words without echoing it", async () => {
    await writeIdentity(identity);
    stubReply(403, { error: "invalid_code" });
    expect(await runVip([CODE])).toBe(1);
    expect(stderr).toBe("That code is not valid.\n");
    expect(stderr).not.toContain(CODE);
  });

  it("explains a lockout and a closed VIP area", async () => {
    await writeIdentity(identity);
    stubReply(429, { error: "too_many_attempts" });
    expect(await runVip([CODE])).toBe(1);
    expect(stderr).toBe("Too many wrong codes. Try again in 15 minutes.\n");

    stderr = "";
    stubReply(503, { error: "vip_unavailable" });
    expect(await runVip([CODE])).toBe(1);
    expect(stderr).toBe("VIP access is closed right now.\n");
  });
});
