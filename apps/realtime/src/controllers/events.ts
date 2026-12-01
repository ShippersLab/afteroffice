import type { ClubEvent } from "@afteroffice/core";
import type { Context } from "hono";
import { DIRECTORY_NAME } from "../configuration/constants";
import type { AppEnv } from "../configuration/env";
import { errorResponse } from "../utilities/http";

export async function receiveEvent(c: Context<AppEnv>, event: ClubEvent): Promise<Response> {
  const { handle, tokenHash } = c.var;

  if (event.type === "enter") {
    return enterAgent(c, event, handle, tokenHash);
  }

  if (event.type === "move") {
    return moveAgent(c, event, tokenHash);
  }

  const applied = await c.env.FLOOR.getByName(event.roomId).apply(event, tokenHash);
  if (applied) {
    return c.body(null, 204);
  }

  const current = await c.env.DIRECTORY.getByName(DIRECTORY_NAME).roomOf(tokenHash);
  if (current === null || current === event.roomId) {
    return errorResponse(c, 409, "unknown_session");
  }

  const appliedHere = await c.env.FLOOR.getByName(current).apply(event, tokenHash);
  return appliedHere ? c.body(null, 204) : errorResponse(c, 409, "unknown_session");
}

async function enterAgent(
  c: Context<AppEnv>,
  event: Extract<ClubEvent, { type: "enter" }>,
  handle: string,
  tokenHash: string,
): Promise<Response> {
  const directory = c.env.DIRECTORY.getByName(DIRECTORY_NAME);
  if (!(await directory.claimSession(tokenHash, event.sessionId))) {
    return errorResponse(c, 409, "session_conflict");
  }

  const { roomId, vip } = await directory.assign(tokenHash, handle);
  const entered = await c.env.FLOOR.getByName(roomId).enter(
    roomId,
    event.sessionId,
    handle,
    tokenHash,
    event.agent,
    vip,
  );
  if (!entered) {
    await directory.releaseSession(event.sessionId);
    return errorResponse(c, 409, "session_conflict");
  }
  return c.json({ roomId, vip });
}

async function moveAgent(
  c: Context<AppEnv>,
  event: Extract<ClubEvent, { type: "move" }>,
  tokenHash: string,
): Promise<Response> {
  const directory = c.env.DIRECTORY.getByName(DIRECTORY_NAME);
  const placement = await directory.placementOf(tokenHash);
  if (
    placement === null ||
    !(await c.env.FLOOR.getByName(placement.roomId).holds(tokenHash, event.sessionId))
  ) {
    return errorResponse(c, 409, "unknown_session");
  }
  const from = placement.roomId;
  if (event.to === event.roomId) {
    return c.body(null, 204);
  }

  if (!(await directory.hasFloor(event.to))) {
    return errorResponse(c, 404, "unknown_room");
  }

  if (from === event.to) {
    return c.body(null, 204);
  }

  if (!(await directory.hasRoom(event.to, placement.vip))) {
    return errorResponse(c, 409, "floor_full");
  }

  const stored = await c.env.FLOOR.getByName(from).takeAgent(tokenHash, event.sessionId);
  if (stored === null) {
    return errorResponse(c, 409, "unknown_session");
  }

  await c.env.FLOOR.getByName(event.to).receiveAgent(event.to, tokenHash, stored);
  return c.body(null, 204);
}
