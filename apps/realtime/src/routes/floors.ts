import { Hono } from "hono";
import type { AppEnv } from "../configuration/env";
import { readFloors } from "../controllers/floors";
import { byIp, rateLimit } from "../middleware/rate-limit";
import { publicCors } from "../middleware/security";

export const floorsRoutes = new Hono<AppEnv>()
  .use("/floors", publicCors)
  .get("/floors", rateLimit("LIVE_LIMITER", byIp("floors")), readFloors);
