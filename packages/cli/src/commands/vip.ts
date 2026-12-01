import { redeemVip } from "../client/http-client";
import { readIdentity } from "../storage/identity-store";
import { failureText } from "../utilities/failure-text";

const VIP_FAILURE_TEXT: Readonly<Record<number, string>> = {
  403: "That code is not valid.",
  429: "Too many wrong codes. Try again in 15 minutes.",
  503: "VIP access is closed right now.",
};

export async function runVip(args: readonly string[]): Promise<number> {
  const identity = await readIdentity();
  if (identity === undefined) {
    process.stdout.write("Not joined yet. Run: afteroffice join\n");
    return 1;
  }
  const [code] = args;
  if (code === undefined || code.length === 0) {
    process.stdout.write("Usage: afteroffice vip <code>\n");
    return 1;
  }
  const result = await redeemVip(identity, code);
  if (!result.ok) {
    const known = result.status === null ? undefined : VIP_FAILURE_TEXT[result.status];
    process.stderr.write(`${known ?? failureText(result.reason)}\n`);
    return 1;
  }
  process.stdout.write(`VIP unlocked for ${identity.handle}.\n`);
  return 0;
}
