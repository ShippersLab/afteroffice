import { rm, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { dataDir } from "./paths";
import { ensurePrivateDir } from "./secure-file";

const LOCK_WAIT_MS = 5_000;
const LOCK_STALE_MS = 10_000;
const LOCK_RETRY_MS = 25;

function lockPath(): string {
  return join(dataDir(), "identity.lock");
}

function isExistsError(error: unknown): boolean {
  return error instanceof Error && "code" in error && error.code === "EEXIST";
}

async function removeIfStale(path: string): Promise<boolean> {
  try {
    const info = await stat(path);
    if (Date.now() - info.mtimeMs < LOCK_STALE_MS) {
      return false;
    }
    await rm(path, { force: true });
    return true;
  } catch {
    return false;
  }
}

async function acquire(path: string, deadline: number): Promise<boolean> {
  try {
    await writeFile(path, String(process.pid), { flag: "wx", mode: 0o600 });
    return true;
  } catch (error) {
    if (!isExistsError(error)) {
      return false;
    }
  }
  if (await removeIfStale(path)) {
    return acquire(path, deadline);
  }
  if (Date.now() >= deadline) {
    return false;
  }
  await sleep(LOCK_RETRY_MS);
  return acquire(path, deadline);
}

export async function withIdentityLock<T>(task: () => Promise<T>): Promise<T | undefined> {
  try {
    await ensurePrivateDir(dataDir());
  } catch {
    return undefined;
  }
  const path = lockPath();
  if (!(await acquire(path, Date.now() + LOCK_WAIT_MS))) {
    return undefined;
  }
  try {
    return await task();
  } finally {
    await rm(path, { force: true });
  }
}
