import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import type { AppEnv } from "../configuration/env";
import { redeemVip } from "../controllers/vip";
import { bearerToken, resolveAccount } from "../middleware/auth";
import { byIp, byTokenHash, rateLimit } from "../middleware/rate-limit";
import { errorResponse } from "../utilities/http";
import { VipRedeemRequestSchema } from "../validators/vip";

const VIP_BODY_BYTES = 512;

export const vipRoutes = new Hono<AppEnv>().post(
  "/vip/redeem",
  bearerToken,
  rateLimit("VIP_LIMITER", byTokenHash),
  rateLimit("VIP_LIMITER", byIp("vip")),
  resolveAccount,
  bodyLimit({
    maxSize: VIP_BODY_BYTES,
    onError: (c) => errorResponse(c, 413, "too_large"),
  }),
  zValidator("json", VipRedeemRequestSchema, (result, c) =>
    result.success ? undefined : errorResponse(c, 400, "invalid_code"),
  ),
  (c) => redeemVip(c, c.req.valid("json")),
);
