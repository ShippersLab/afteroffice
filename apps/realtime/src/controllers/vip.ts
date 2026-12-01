import type { Context } from "hono";
import { DIRECTORY_NAME } from "../configuration/constants";
import type { AppEnv } from "../configuration/env";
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

  await directory.grantVip(tokenHash);
  return c.json({ vip: true });
}
