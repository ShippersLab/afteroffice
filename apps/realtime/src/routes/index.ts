import { Hono } from "hono";
import type { AppEnv } from "../configuration/env";
import { eventsRoutes } from "./events";
import { floorsRoutes } from "./floors";
import { joinRoutes } from "./join";
import { liveRoutes } from "./live";
import { nameRoutes } from "./name";
import { statsRoutes } from "./stats";
import { vipRoutes } from "./vip";
import { whereRoutes } from "./where";

export const v1Routes = new Hono<AppEnv>()
  .route("/", joinRoutes)
  .route("/", eventsRoutes)
  .route("/", floorsRoutes)
  .route("/", liveRoutes)
  .route("/", nameRoutes)
  .route("/", statsRoutes)
  .route("/", vipRoutes)
  .route("/", whereRoutes);
