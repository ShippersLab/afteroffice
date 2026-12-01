import type { Context } from "hono";
import { DIRECTORY_NAME } from "../configuration/constants";
import type { AppEnv } from "../configuration/env";
import type { VipGrant } from "../durable-objects/directory/directory";
import { hashToken } from "../services/tokens";
import { sameText } from "../services/vip";
import { errorResponse } from "../utilities/http";
import type { VipRedeemRequest } from "../validators/vip";

export async function redeemVip(c: Context<AppEnv>, body: VipRedeemRequest): Promise<Response> {
  const expected = c.env.VIP_INVITE_HASH;
  if (expected === undefined || expected.length === 0) {
    return errorResponse(c, 503, "vip_unavailable");
  }

  const directory = c.env.DIRECTORY.getByName(DIRECTORY_NAME);
  const { tokenHash } = c.var;
  const now = Date.now();

  if (await directory.vipLocked(tokenHash, now)) {
    return errorResponse(c, 429, "too_many_attempts");
  }

  if (!sameText(await hashToken(body.code), expected)) {
    await directory.recordVipFailure(tokenHash, now);
    return errorResponse(c, 403, "invalid_code");
  }

  const grant = await directory.grantVip(tokenHash);
  if (grant !== null) {
    await promoteAgent(c, tokenHash, grant);
  }
  return c.json({ vip: true });
}

async function promoteAgent(c: Context<AppEnv>, tokenHash: string, grant: VipGrant): Promise<void> {
  const current = c.env.FLOOR.getByName(grant.roomId);
  const sessionId = await current.promoteVip(tokenHash);
  if (sessionId === null || grant.target === grant.roomId) {
    return;
  }
  const stored = await current.takeAgent(tokenHash, sessionId);
  if (stored !== null) {
    await c.env.FLOOR.getByName(grant.target).receiveAgent(grant.target, tokenHash, stored);
  }
}
