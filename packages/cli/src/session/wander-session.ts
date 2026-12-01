import type { SessionId } from "@afteroffice/core";
import { fetchFloors, sendEventAs } from "../client/http-client";
import type { Identity } from "../storage/identity-store";
import { readSession, writeSession } from "./session-store";
import { pickWanderTarget, type Rand, secureRandom, shouldWander } from "./wander";

export async function wanderSession(
  identity: Identity,
  sessionId: SessionId,
  rand: Rand = secureRandom,
): Promise<void> {
  if (!shouldWander(rand)) {
    return;
  }
  const session = await readSession(sessionId);
  if (session === undefined) {
    return;
  }
  const floors = await fetchFloors(identity.url);
  if (floors === undefined) {
    return;
  }
  const target = pickWanderTarget(floors.floors, session.roomId, rand);
  if (target === undefined) {
    return;
  }
  const result = await sendEventAs(identity, {
    type: "move",
    sessionId,
    roomId: session.roomId,
    to: target,
  });
  if (!result.ok) {
    return;
  }
  const current = await readSession(sessionId);
  if (current !== undefined) {
    await writeSession(sessionId, { ...current, roomId: target });
  }
}
