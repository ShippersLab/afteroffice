import { floorNumber, floorRoomId, type RoomId } from "@afteroffice/core";

export const FLOOR_PARAM = "floor";
const FLOOR_EVENT = "afteroffice:floor";
const FLOOR_PATTERN = /^[1-9][0-9]{0,4}$/;

export const parseFloorParam = (search: string): RoomId | undefined => {
  const value = new URLSearchParams(search).get(FLOOR_PARAM);
  return value !== null && FLOOR_PATTERN.test(value) ? floorRoomId(Number(value)) : undefined;
};

export const withFloorParam = (search: string, roomId: RoomId | undefined): string => {
  const params = new URLSearchParams(search);
  if (roomId) params.set(FLOOR_PARAM, String(floorNumber(roomId)));
  else params.delete(FLOOR_PARAM);
  const next = params.toString();
  return next ? `?${next}` : "";
};

export const selectFloor = (roomId: RoomId | undefined, replace = false): void => {
  const search = withFloorParam(window.location.search, roomId);
  if (search === window.location.search) return;
  const url = `${window.location.pathname}${search}${window.location.hash}`;
  if (replace) window.history.replaceState(null, "", url);
  else window.history.pushState(null, "", url);
  window.dispatchEvent(new Event(FLOOR_EVENT));
};

export const subscribeToFloor = (listener: () => void): (() => void) => {
  window.addEventListener("popstate", listener);
  window.addEventListener(FLOOR_EVENT, listener);
  return () => {
    window.removeEventListener("popstate", listener);
    window.removeEventListener(FLOOR_EVENT, listener);
  };
};

export const readFloorSearch = (): string => window.location.search;
