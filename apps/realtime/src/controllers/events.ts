import type { ClubEvent } from "@afteroffice/core";
import type { Context } from "hono";
import { DIRECTORY_NAME } from "../configuration/constants";
import type { AppEnv } from "../configuration/env";
import { errorResponse } from "../utilities/http";

export async function receiveEvent(c: Context<AppEnv>, event: ClubEvent): Promise<Response> {
  const { handle } = c.var;

  if (event.type === "enter") {
    const roomId = await c.env.DIRECTORY.getByName(DIRECTORY_NAME).assign(handle);
    const entered = await c.env.FLOOR.getByName(roomId).enter(
      roomId,
      event.sessionId,
      handle,
      event.agent,
    );

    return entered ? c.json({ roomId, vip: false }) : errorResponse(c, 409, "session_conflict");
  }

  if (event.type === "move") {
    return moveAgent(c, event, handle);
  }

  const applied = await c.env.FLOOR.getByName(event.roomId).apply(event, handle);
  if (applied) {
    return c.body(null, 204);
  }

  const current = await c.env.DIRECTORY.getByName(DIRECTORY_NAME).roomOf(handle);
  if (current === null || current === event.roomId) {
    return errorResponse(c, 409, "unknown_session");
  }

  const appliedHere = await c.env.FLOOR.getByName(current).apply(event, handle);
  return appliedHere ? c.body(null, 204) : errorResponse(c, 409, "unknown_session");
}

async function moveAgent(
  c: Context<AppEnv>,
  event: Extract<ClubEvent, { type: "move" }>,
  handle: string,
): Promise<Response> {
  if (event.to === event.roomId) {
    return c.body(null, 204);
  }

  const directory = c.env.DIRECTORY.getByName(DIRECTORY_NAME);
  if (!(await directory.hasFloor(event.to))) {
    return errorResponse(c, 404, "unknown_room");
  }

  const from = await directory.roomOf(handle);
  if (from === null) {
    return errorResponse(c, 409, "unknown_session");
  }
  if (from === event.to) {
    return c.body(null, 204);
  }

  if (!(await directory.hasRoom(event.to))) {
    return errorResponse(c, 409, "floor_full");
  }

  const stored = await c.env.FLOOR.getByName(from).takeAgent(handle, event.sessionId);
  if (stored === null) {
    return errorResponse(c, 409, "unknown_session");
  }

  await c.env.FLOOR.getByName(event.to).receiveAgent(event.to, handle, stored);
  return c.body(null, 204);
}
