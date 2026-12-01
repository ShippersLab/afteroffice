import { ensureIdentity, join } from "../../client/http-client";

const mode = process.argv[2];
if (mode === "join") {
  const result = await join();
  process.stdout.write(`${result.ok ? result.identity.handle : result.reason}\n`);
} else {
  const identity = await ensureIdentity();
  process.stdout.write(`${identity?.handle ?? "none"}\n`);
}
