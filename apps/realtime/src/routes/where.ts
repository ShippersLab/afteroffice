import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import type { AppEnv } from "../configuration/env";
import { readWhere } from "../controllers/where";
import { byIp, rateLimit } from "../middleware/rate-limit";
import { publicCors } from "../middleware/security";
import { errorResponse } from "../utilities/http";
import { WhereParamsSchema } from "../validators/where";

export const whereRoutes = new Hono<AppEnv>().use("/where/:handle", publicCors).get(
  "/where/:handle",
  rateLimit("LIVE_LIMITER", byIp("where")),
  zValidator("param", WhereParamsSchema, (result, c) =>
    result.success ? undefined : errorResponse(c, 400, "invalid_handle"),
  ),
  (c) => readWhere(c, c.req.valid("param")),
);
