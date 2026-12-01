import type { FloorSummary, RoomId } from "@afteroffice/core";

export const WANDER_ODDS = 4;

export type Rand = () => number;

export function secureRandom(): number {
  const buffer = new Uint32Array(1);
  crypto.getRandomValues(buffer);
  return (buffer[0] ?? 0) / 0x1_0000_0000;
}

export function shouldWander(rand: Rand = secureRandom): boolean {
  return Math.floor(rand() * WANDER_ODDS) === 0;
}

export function pickWanderTarget(
  floors: readonly FloorSummary[],
  currentRoomId: RoomId,
  rand: Rand = secureRandom,
): RoomId | undefined {
  const open = floors.filter(
    (floor) => floor.roomId !== currentRoomId && floor.online < floor.capacity,
  );
  if (open.length === 0) {
    return undefined;
  }
  return open[Math.floor(rand() * open.length)]?.roomId;
}
