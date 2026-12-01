import type { WhereResponse } from "@afteroffice/core";
import type { Context } from "hono";
import { DIRECTORY_NAME } from "../configuration/constants";
import type { AppEnv } from "../configuration/env";
import { errorResponse } from "../utilities/http";
import type { WhereParams } from "../validators/where";

export async function readWhere(c: Context<AppEnv>, params: WhereParams): Promise<Response> {
  const roomId = await c.env.DIRECTORY.getByName(DIRECTORY_NAME).roomOfHandle(params.handle);
  if (roomId === null) {
    return errorResponse(c, 404, "unknown_handle");
  }

  const body: WhereResponse = { handle: params.handle, roomId };
  return c.json(body);
}
