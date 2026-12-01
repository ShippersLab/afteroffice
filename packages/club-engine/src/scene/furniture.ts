import type { ClubLayout, Piece, PieceKind } from "../layouts/types";
import { feetDepth, TILE_W, tileCenter, tileToScreen } from "../mathematics/iso";
import { sponsorFor } from "../sponsors";
import { COLOR } from "../sprites/palette";
import { type Pixels, scaled } from "../sprites/pixels";
import { discPixels } from "./floor-art";
import { type BoxColors, isoBox } from "./iso-box";
import {
  decorateFirePit,
  decorateJukebox,
  decorateLounger,
  decorateTub,
  FIRE_COLORS,
  JUKEBOX_COLORS,
  LOUNGER_COLORS,
  TUB_COLORS,
} from "./leisure-art";
import { PLACEMENTS, placeholderPixels, sponsorSignPixels } from "./placements";
import { decoratePool, POOL_COLORS } from "./pool-art";
import { plantPixels } from "./props";
import { topPoint } from "./top-face";

export type FurnitureItem = {
  readonly kind: PieceKind;
  readonly key: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly build: () => Pixels;
};

const WOOD: BoxColors = { top: 0x6049cf, left: 0x41309a, right: 0x2e2552, line: COLOR.ink };
const BOOTH: BoxColors = { top: 0x41309a, left: COLOR.line, right: COLOR.velvet, line: COLOR.ink };
const SPEAKER: BoxColors = {
  top: COLOR.line,
  left: COLOR.velvet,
  right: COLOR.panel,
  line: COLOR.ink,
};
const SOFA: BoxColors = { top: 0xb02a74, left: 0x8c1f5c, right: 0x5e1540, line: COLOR.ink };

function boxItem(
  kind: PieceKind,
  key: string,
  tx: number,
  ty: number,
  dims: { w: number; d: number; h: number },
  colors: BoxColors,
  z: number,
  decorate?: (box: Pixels) => void,
): FurnitureItem {
  const origin = tileToScreen(tx, ty);
  return {
    kind,
    key,
    x: Math.round(origin.x - (dims.d * TILE_W) / 2),
    y: Math.round(origin.y - dims.h),
    z,
    build: () => {
      const box = isoBox(dims.w, dims.d, dims.h, colors);
      decorate?.(box);
      return box;
    },
  };
}

function decorateBooth(box: Pixels): void {
  const deck = discPixels(16, 8, COLOR.lilac);
  deck.fillRect(7, 3, 2, 2, COLOR.ink);
  for (const u of [0.5, 2.5]) {
    const p = topPoint(1, u, 0.5);
    box.blit(deck, p.x - 8, p.y - 4);
  }
  for (let cx = 20; cx < 110; cx += 10) {
    const color = (cx / 10) % 2 === 0 ? COLOR.magenta : COLOR.cyan;
    box.fillRect(cx, 20 + Math.floor(cx / 2) + 10, 2, 2, color);
  }
}

function decorateSpeaker(box: Pixels): void {
  box.blit(discPixels(14, 9, COLOR.ink), 13, 30, { shear: 0.5 });
  box.blit(discPixels(6, 4, COLOR.line), 17, 33, { shear: 0.5 });
}

const BAR_SIGN_W = 88;
const BAR_SIGN_RISE = 44;
const BOTTLE_COLORS = [COLOR.cyan, COLOR.magenta, COLOR.lilac, COLOR.cyan, COLOR.magenta] as const;

function decorateBar(box: Pixels, length: number): void {
  for (let index = 0; index < length; index += 1) {
    const color = BOTTLE_COLORS[index % BOTTLE_COLORS.length] ?? COLOR.cyan;
    const p = topPoint(length, 0.5, index + 0.5);
    box.fillRect(p.x - 2, p.y - 9, 4, 8, color);
    box.fillRect(p.x - 1, p.y - 12, 2, 3, color);
    box.fillRect(p.x - 2, p.y - 9, 1, 8, COLOR.ink);
  }
  const sponsor = sponsorFor("bar");
  const sign =
    sponsor.name.length > 0
      ? sponsorSignPixels(sponsor.name, PLACEMENTS.bar)
      : placeholderPixels(PLACEMENTS.bar);
  const x = Math.round(TILE_W / 2 + (length * (TILE_W / 2) - BAR_SIGN_W) / 2);
  const top = (1 + length) * 20 - (x - TILE_W / 2) / 2;
  box.blit(sign, x, Math.round(top + 8 - BAR_SIGN_RISE), { scale: 2, shear: -0.5 });
}

function decorateVipBar(box: Pixels): void {
  for (const [index, color] of [COLOR.cyan, COLOR.magenta].entries()) {
    const p = topPoint(1, index + 0.5, 0.5);
    box.fillRect(p.x - 2, p.y - 8, 3, 7, color);
  }
}

function decorateArcade(box: Pixels): void {
  box.blit(discPixels(16, 11, COLOR.ink), 11, 20, { scale: 2, shear: 0.5 });
  box.blit(discPixels(11, 7, COLOR.cyan), 16, 23, { scale: 2, shear: 0.5 });
  box.fillRect(53, 47, 10, 2, COLOR.magenta);
  box.fillRect(54, 52, 8, 2, COLOR.cyan);
}

function sofaItems(piece: Piece): FurnitureItem[] {
  const z = feetDepth(piece.x, piece.y);
  if (piece.h > piece.w) {
    const d = piece.h;
    return [
      boxItem("sofa", `sofa-back-${d}`, piece.x, piece.y, { w: 0.4, d, h: 40 }, SOFA, z - 1),
      boxItem("sofa", `sofa-seat-${d}`, piece.x + 0.4, piece.y, { w: 0.6, d, h: 22 }, SOFA, z),
    ];
  }
  const w = piece.w;
  return [
    boxItem("sofa-h", `sofa-h-back-${w}`, piece.x, piece.y, { w, d: 0.4, h: 40 }, SOFA, z - 1),
    boxItem("sofa-h", `sofa-h-seat-${w}`, piece.x, piece.y + 0.4, { w, d: 0.6, h: 22 }, SOFA, z),
  ];
}

function plantItem(piece: Piece): FurnitureItem {
  const center = tileCenter(piece.x, piece.y);
  return {
    kind: "plant",
    key: "plant",
    x: Math.round(center.x - 18),
    y: Math.round(center.y + 12 - 36),
    z: feetDepth(piece.x, piece.y),
    build: () => scaled(plantPixels(), 4),
  };
}

function itemsFor(piece: Piece): FurnitureItem[] {
  const { x, y, w, h } = piece;
  const z = feetDepth(x, y);
  switch (piece.kind) {
    case "booth":
      return [boxItem("booth", `booth-${w}`, x, y, { w, d: 1, h: 30 }, BOOTH, z, decorateBooth)];
    case "speaker":
      return [
        boxItem("speaker", "speaker", x, y, { w: 1, d: 1, h: 40 }, SPEAKER, z, decorateSpeaker),
      ];
    case "bar":
      return [
        boxItem("bar", `bar-${h}`, x, y, { w: 1, d: h, h: 30 }, WOOD, z, (box) =>
          decorateBar(box, h),
        ),
      ];
    case "sofa":
    case "sofa-h":
      return sofaItems(piece);
    case "vip-sofa":
      return [boxItem("vip-sofa", `vip-sofa-${w}`, x, y, { w, d: 1, h: 36 }, SOFA, z)];
    case "vip-bar":
      return [boxItem("vip-bar", "vip-bar", x, y, { w: 1, d: 1, h: 26 }, WOOD, z, decorateVipBar)];
    case "pool-table":
      return [
        boxItem("pool-table", "pool-table", x, y, { w, d: h, h: 22 }, POOL_COLORS, z, decoratePool),
      ];
    case "arcade":
      return [boxItem("arcade", "arcade", x, y, { w: 1, d: 1, h: 44 }, BOOTH, z, decorateArcade)];
    case "jukebox":
      return [
        boxItem(
          "jukebox",
          "jukebox",
          x,
          y,
          { w: 1, d: 1, h: 44 },
          JUKEBOX_COLORS,
          z,
          decorateJukebox,
        ),
      ];
    case "lounger":
      return [
        boxItem("lounger", `lounger-${h}`, x, y, { w: 1, d: h, h: 12 }, LOUNGER_COLORS, z, (box) =>
          decorateLounger(box, 1, h),
        ),
      ];
    case "hot-tub":
      return [
        boxItem("hot-tub", `hot-tub-${w}x${h}`, x, y, { w, d: h, h: 18 }, TUB_COLORS, z, (box) =>
          decorateTub(box, w, h),
        ),
      ];
    case "fire-pit":
      return [
        boxItem("fire-pit", `fire-pit-${w}x${h}`, x, y, { w, d: h, h: 14 }, FIRE_COLORS, z, (box) =>
          decorateFirePit(box, w, h),
        ),
      ];
    case "plant":
      return [plantItem(piece)];
  }
}

export function furnitureItems(layout: ClubLayout): FurnitureItem[] {
  return layout.pieces.flatMap((piece) => itemsFor(piece));
}
