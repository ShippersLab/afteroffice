import type { Tile } from "../mathematics/iso";
import type { PlacementId } from "../scene/placements";
import type { LayoutId } from "./floor-names";
import type { Rect } from "./geometry";

export const ZONE_IDS = ["dance", "dj", "bar", "sofa", "door", "spill", "vip"] as const;

export type ZoneId = (typeof ZONE_IDS)[number];

export type PieceKind =
  | "booth"
  | "speaker"
  | "bar"
  | "sofa"
  | "sofa-h"
  | "vip-sofa"
  | "vip-bar"
  | "pool-table"
  | "arcade"
  | "jukebox"
  | "lounger"
  | "hot-tub"
  | "fire-pit"
  | "plant";

export type VipSide = "left" | "right" | "back" | "front";

export type Piece = Rect & { readonly kind: PieceKind };

export type Decal = {
  readonly id: PlacementId;
  readonly side: "right" | "left";
  readonly u: number;
  readonly lift: number;
};

export type WallColors = { readonly base: number; readonly alt: number };

export type Mood = {
  readonly floorA: number;
  readonly floorB: number;
  readonly edge: number;
  readonly danceA: number;
  readonly danceB: number;
  readonly vipA: number;
  readonly vipB: number;
  readonly vipEdge: number;
  readonly wallRight: WallColors;
  readonly wallLeft: WallColors;
  readonly glowA: number;
  readonly glowB: number;
  readonly spots: readonly [number, number, number];
  readonly trim: readonly [number, number, number];
  readonly barGlow: number;
};

export type LayoutSpec = {
  readonly id: LayoutId;
  readonly wall: "speakers" | "skyline";
  readonly stringLights: boolean;
  readonly dance: Rect;
  readonly vip: Rect;
  readonly vipGate: { readonly side: VipSide; readonly at: number };
  readonly door: Tile;
  readonly equalizerU?: number;
  readonly zones: {
    readonly dj: readonly Rect[];
    readonly bar: readonly Rect[];
    readonly sofa: readonly Rect[];
    readonly door: readonly Rect[];
    readonly spill: readonly Rect[];
  };
  readonly lanes: readonly Rect[];
  readonly pieces: readonly Piece[];
  readonly decals: readonly Decal[];
  readonly mood: Mood;
};

export type ClubLayout = LayoutSpec & {
  readonly zoneRects: Readonly<Record<ZoneId, readonly Rect[]>>;
  readonly zoneTiles: Readonly<Record<ZoneId, readonly Tile[]>>;
  readonly blocked: ReadonlySet<string>;
  readonly barGlow: readonly Tile[];
};
