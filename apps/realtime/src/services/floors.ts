import {
  type FloorSummary,
  floorNumber,
  floorRoomId,
  MIN_VISIBLE_FLOORS,
  type RoomId,
} from "@afteroffice/core";
import { MIN_ALARM_DELAY_MS } from "../configuration/constants";

export type FloorCount = { floor: number; count: number };

export function pickFloor(floors: readonly FloorCount[], capacity: number): number {
  const counts = new Map(floors.map((entry) => [entry.floor, entry.count]));
  let floor = 1;
  while ((counts.get(floor) ?? 0) >= capacity) {
    floor += 1;
  }
  return floor;
}

export function hasCapacity(
  floors: readonly FloorCount[],
  floor: number,
  capacity: number,
): boolean {
  return (floors.find((entry) => entry.floor === floor)?.count ?? 0) < capacity;
}

export function busiestFloor(floors: readonly FloorCount[]): number {
  let best: FloorCount | undefined;
  for (const entry of floors) {
    if (
      best === undefined ||
      entry.count > best.count ||
      (entry.count === best.count && entry.floor < best.floor)
    ) {
      best = entry;
    }
  }
  return best !== undefined && best.count > 0 ? best.floor : 1;
}

export function nextAlarmAt(oldestSeen: number, now: number, timeoutMs: number): number {
  return Math.max(oldestSeen + timeoutMs, now + MIN_ALARM_DELAY_MS);
}

export function floorSummaries(floors: readonly FloorCount[], capacity: number): FloorSummary[] {
  const byFloor = new Map<number, number>();
  for (let floor = 1; floor <= MIN_VISIBLE_FLOORS; floor += 1) {
    byFloor.set(floor, 0);
  }

  for (const entry of floors) {
    byFloor.set(entry.floor, entry.count);
  }
  return [...byFloor.entries()]
    .toSorted(([a], [b]) => a - b)
    .map(([floor, online]) => ({
      roomId: floorRoomId(floor),
      online,
      capacity,
    }));
}

export function pickVipFloor(
  floors: readonly FloorCount[],
  vipCounts: ReadonlyMap<number, number>,
  capacity: number,
  vipCapacity: number,
): number {
  const counts = new Map(floors.map((entry) => [entry.floor, entry.count]));
  let floor = 1;
  while ((counts.get(floor) ?? 0) >= capacity || (vipCounts.get(floor) ?? 0) >= vipCapacity) {
    floor += 1;
  }
  return floor;
}

export function countVipsByFloor(
  placements: readonly { roomId: RoomId; vip: boolean }[],
): Map<number, number> {
  const counts = new Map<number, number>();
  for (const placement of placements) {
    if (placement.vip) {
      const floor = floorNumber(placement.roomId);
      counts.set(floor, (counts.get(floor) ?? 0) + 1);
    }
  }
  return counts;
}
