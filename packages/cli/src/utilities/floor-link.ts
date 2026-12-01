import { floorNumber, type RoomId } from "@afteroffice/core";

export function floorLink(webUrl: string, roomId: RoomId, handle: string): string {
  const params = new URLSearchParams({ floor: String(floorNumber(roomId)), agent: handle });
  return `${webUrl}/?${params.toString()}`;
}
