export const LAYOUT_IDS = ["main", "lounge", "rooftop"] as const;

export type LayoutId = (typeof LAYOUT_IDS)[number];

export type FloorName = { readonly name: string; readonly short: string };

export const FLOOR_NAMES: Readonly<Record<LayoutId, FloorName>> = {
  main: { name: "Main Floor", short: "Main" },
  lounge: { name: "Lounge", short: "Lounge" },
  rooftop: { name: "Rooftop", short: "Rooftop" },
};

export function layoutIdForFloor(floor: number): LayoutId {
  const index = (Math.max(1, Math.floor(floor)) - 1) % LAYOUT_IDS.length;
  return LAYOUT_IDS[index] ?? "main";
}

export function floorName(floor: number): FloorName {
  return FLOOR_NAMES[layoutIdForFloor(floor)];
}
