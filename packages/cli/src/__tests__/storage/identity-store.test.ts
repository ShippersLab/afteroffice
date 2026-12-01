import { mkdtemp, readdir, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { readIdentity, writeIdentity } from "../../storage/identity-store";

let home: string;

beforeEach(async () => {
  home = await mkdtemp(join(tmpdir(), "ao-store-"));
  process.env.AFTEROFFICE_HOME = home;
});

afterEach(async () => {
  await rm(home, { recursive: true, force: true });
  delete process.env.AFTEROFFICE_HOME;
});

const identity = {
  handle: "sleepy-otter-42",
  token: "0123456789abcdef",
  url: "https://api.afteroffice.club",
};

describe("writeIdentity", () => {
  it("writes atomically with private mode and leaves no temp file", async () => {
    await writeIdentity(identity);
    expect(await readdir(home)).toEqual(["identity.json"]);
    expect((await stat(join(home, "identity.json"))).mode & 0o777).toBe(0o600);
    expect(await readIdentity()).toEqual(identity);
  });

  it("ignores a half-written leftover file", async () => {
    await writeFile(join(home, "identity.json.123.partial.tmp"), '{"handle":');
    expect(await readIdentity()).toBeUndefined();
    await writeIdentity(identity);
    expect(await readIdentity()).toEqual(identity);
  });
});
