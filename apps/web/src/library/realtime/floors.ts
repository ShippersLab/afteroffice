import {
  type FloorSummary,
  type FloorsResponse,
  FloorsResponseSchema,
  floorNumber,
  type RoomId,
} from "@afteroffice/core";

export const parseFloorsResponse = (data: unknown): FloorsResponse | undefined => {
  const result = FloorsResponseSchema.safeParse(data);
  return result.success ? result.data : undefined;
};

export const sortFloors = (floors: readonly FloorSummary[]): FloorSummary[] =>
  floors.toSorted((a, b) => floorNumber(a.roomId) - floorNumber(b.roomId));

export const isFull = (floor: FloorSummary): boolean => floor.online >= floor.capacity;

export const adjacentFloor = (
  floors: readonly FloorSummary[],
  current: RoomId | undefined,
  direction: 1 | -1,
): RoomId | undefined => {
  const sorted = sortFloors(floors);
  const index = sorted.findIndex((floor) => floor.roomId === current);
  if (index === -1) return undefined;
  return sorted[index + direction]?.roomId;
};

export const withCurrentFloor = (
  floors: readonly FloorSummary[],
  current: RoomId | undefined,
  online: number,
): FloorSummary[] => {
  if (!current || floors.some((floor) => floor.roomId === current)) return sortFloors(floors);
  const capacity = floors[0]?.capacity ?? 1;
  return sortFloors([...floors, { roomId: current, online, capacity }]);
};
