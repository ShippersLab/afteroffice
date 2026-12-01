import { floorNumber, type RoomId } from "@afteroffice/core";
import { compileLayout } from "./compile";
import { LAYOUT_IDS, type LayoutId, layoutIdForFloor } from "./floor-names";
import { LOUNGE } from "./lounge";
import { MAIN_FLOOR } from "./main-floor";
import { ROOFTOP } from "./rooftop";
import type { ClubLayout } from "./types";

export const MAIN_LAYOUT = compileLayout(MAIN_FLOOR);

export const LAYOUTS: Readonly<Record<LayoutId, ClubLayout>> = {
  main: MAIN_LAYOUT,
  lounge: compileLayout(LOUNGE),
  rooftop: compileLayout(ROOFTOP),
};

export const LAYOUT_LIST: readonly ClubLayout[] = LAYOUT_IDS.map((id) => LAYOUTS[id]);

export function layoutForFloor(floor: number): ClubLayout {
  return LAYOUTS[layoutIdForFloor(floor)];
}

export function layoutForRoom(roomId: RoomId): ClubLayout {
  return layoutForFloor(floorNumber(roomId));
}
