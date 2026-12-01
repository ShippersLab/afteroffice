import { Container, Graphics, Sprite, type Texture } from "pixi.js";
import { GRID_SIZE } from "../layouts/geometry";
import type { ClubLayout, Decal } from "../layouts/types";
import { feetDepth, tileCenter, tileToScreen } from "../mathematics/iso";
import { sponsorFor } from "../sponsors";
import { COLOR } from "../sprites/palette";
import { type Pixels, scaled } from "../sprites/pixels";
import { cachedTexture } from "../sprites/textures";
import { isDanceTile, isVipTile } from "../state/layout";
import { discoBallPixels } from "./disco-ball-art";
import {
  discPixels,
  floorTile,
  glowTile,
  skylineStrip,
  WALL_H,
  WALL_SPAN,
  wallStrip,
} from "./floor-art";
import { furnitureItems } from "./furniture";
import { buildParty } from "./party-builder";
import { PLACEMENTS, signTexturePixels } from "./placements";
import { doorPixels, stoolPixels, stringLightsPixels } from "./props";
import { ballPositionFor, type GlowTile, SceneFx } from "./scene-fx";
import { buildVipArea } from "./vip-area";

export type ClubScene = {
  readonly root: Container;
  readonly things: Container;
  readonly overlay: Container;
  readonly fx: SceneFx;
};

function sprite(texture: Texture, x: number, y: number, ax = 0, ay = 0): Sprite {
  const result = new Sprite(texture);
  result.anchor.set(ax, ay);
  result.position.set(Math.round(x), Math.round(y));
  return result;
}

function makeClickable(
  sign: Sprite,
  href: string,
  onNavigate: ((href: string) => void) | undefined,
): void {
  if (!onNavigate) return;
  sign.eventMode = "static";
  sign.cursor = "pointer";
  sign.on("pointertap", () => onNavigate(href));
}

function buildFloor(layout: ClubLayout, floor: Container, glow: Container): GlowTile[] {
  const mood = layout.mood;
  const tint = (name: string, fill: number, edge: number): Texture =>
    cachedTexture(`${name}-${layout.id}`, () => floorTile(fill, edge));
  const textures = {
    a: tint("floor-a", mood.floorA, mood.edge),
    b: tint("floor-b", mood.floorB, mood.edge),
    danceA: tint("dance-a", mood.danceA, mood.edge),
    danceB: tint("dance-b", mood.danceB, mood.edge),
    vipA: tint("vip-a", mood.vipA, mood.vipEdge),
    vipB: tint("vip-b", mood.vipB, mood.vipEdge),
    glowA: cachedTexture(`glow-${mood.glowA.toString(16)}`, () => glowTile(mood.glowA)),
    glowB: cachedTexture(`glow-${mood.glowB.toString(16)}`, () => glowTile(mood.glowB)),
  };
  const glowTiles: GlowTile[] = [];
  for (let y = 0; y < GRID_SIZE; y += 1) {
    for (let x = 0; x < GRID_SIZE; x += 1) {
      const parity = (x + y) % 2;
      const tile = { x, y };
      const kind = isVipTile(layout, tile) ? "vip" : isDanceTile(layout, tile) ? "dance" : "floor";
      const even = parity === 0;
      const texture =
        kind === "vip"
          ? even
            ? textures.vipA
            : textures.vipB
          : kind === "dance"
            ? even
              ? textures.danceA
              : textures.danceB
            : even
              ? textures.a
              : textures.b;
      const origin = tileToScreen(x, y);
      floor.addChild(sprite(texture, origin.x, origin.y, 0.5, 0));
      if (kind === "dance") {
        const glowSprite = sprite(
          even ? textures.glowA : textures.glowB,
          origin.x,
          origin.y,
          0.5,
          0,
        );
        glowSprite.blendMode = "add";
        glow.addChild(glowSprite);
        glowTiles.push({ sprite: glowSprite, parity, x, y });
      }
    }
  }
  return glowTiles;
}

function wallDecal(
  back: Container,
  decal: Decal,
  onNavigate: ((href: string) => void) | undefined,
  logos: ReadonlyMap<string, Pixels> | undefined,
): void {
  const { id, side, u, lift } = decal;
  const spec = PLACEMENTS[id];
  const sponsor = sponsorFor(id);
  const logo = logos?.get(id);
  const shear = side === "right" ? 0.5 : -0.5;
  const texture = cachedTexture(`placement-${id}-${side}-${sponsor.name || "empty"}`, () =>
    signTexturePixels(spec, shear, sponsor.name, logo),
  );
  const baseX = side === "right" ? u * 40 : -u * 40;
  const baseY = u * 20;
  const height = spec.gridH * spec.scale;
  const sign = sprite(texture, baseX, baseY - lift - height / 2, 0.5, 0.5);
  makeClickable(sign, sponsor.href, onNavigate);
  back.addChild(sign);
}

function buildWalls(
  layout: ClubLayout,
  back: Container,
  onNavigate: ((href: string) => void) | undefined,
  logos: ReadonlyMap<string, Pixels> | undefined,
): void {
  const strip = layout.wall === "skyline" ? skylineStrip : wallStrip;
  const right = cachedTexture(`wall-right-${layout.id}`, () =>
    strip("right", layout.mood.wallRight),
  );
  const left = cachedTexture(`wall-left-${layout.id}`, () => strip("left", layout.mood.wallLeft));
  back.addChild(sprite(right, 0, -WALL_H));
  back.addChild(sprite(left, -WALL_SPAN, -WALL_H));
  for (const decal of layout.decals) {
    wallDecal(back, decal, onNavigate, logos);
  }
  const door = cachedTexture("door", () => scaled(doorPixels(), 3, -0.5));
  const doorU = layout.door.y + 0.7;
  back.addChild(sprite(door, -doorU * 40, doorU * 20 - 51 - 4, 0.5, 0.5));
}

function buildStringLights(back: Container): void {
  const right = cachedTexture("lights-dr", () => stringLightsPixels("down-right"));
  const left = cachedTexture("lights-dl", () => stringLightsPixels("down-left"));
  for (let i = 0; i < WALL_SPAN / 40; i += 1) {
    const y = -WALL_H + 36 + i * 20;
    back.addChild(sprite(right, i * 40, y));
    back.addChild(sprite(left, -(i + 1) * 40, y));
  }
}

function buildFurniture(layout: ClubLayout, things: Container): { x: number; y: number }[] {
  const speakers: { x: number; y: number }[] = [];
  for (const item of furnitureItems(layout)) {
    const texture = cachedTexture(`furniture-${item.key}`, item.build);
    const piece = sprite(texture, item.x, item.y);
    piece.zIndex = item.z;
    things.addChild(piece);
    if (item.kind === "speaker") {
      speakers.push({ x: item.x, y: item.y });
    }
  }
  const stool = cachedTexture("stool", stoolPixels);
  for (const tile of layout.zoneTiles.bar) {
    const center = tileCenter(tile.x, tile.y);
    const piece = sprite(stool, center.x, center.y + 8, 0.5, 1);
    piece.scale.set(3);
    piece.zIndex = feetDepth(tile.x, tile.y) - 1;
    things.addChild(piece);
  }
  return speakers;
}

export function buildScene(
  layout: ClubLayout,
  onNavigate?: (href: string) => void,
  logos?: ReadonlyMap<string, Pixels>,
): ClubScene {
  const root = new Container();
  const back = new Container();
  const floor = new Container();
  const glow = new Container();
  const things = new Container();
  const top = new Container();
  const overlay = new Container();
  things.sortableChildren = true;
  back.interactiveChildren = true;
  top.interactiveChildren = true;
  for (const layer of [back, floor, glow, things, top, overlay]) {
    root.addChild(layer);
  }
  for (const layer of [floor, glow, overlay]) {
    layer.interactiveChildren = false;
  }
  buildWalls(layout, back, onNavigate, logos);
  if (layout.stringLights) {
    buildStringLights(back);
  }
  const glowTiles = buildFloor(layout, floor, glow);
  const speakers = buildFurniture(layout, things);
  buildVipArea(layout, things);
  const spotTexture = cachedTexture("spot", () => discPixels(24, 12, COLOR.strobe));
  const spots = layout.mood.spots.map((color) => {
    const spot = sprite(spotTexture, 0, 0, 0.5, 0.5);
    spot.scale.set(3);
    spot.tint = color;
    spot.alpha = 0.22;
    spot.blendMode = "add";
    glow.addChild(spot);
    return spot;
  });
  const beams = new Graphics();
  glow.addChildAt(beams, 0);
  const first = cachedTexture("ball-0", () => discoBallPixels(0));
  const ballFrames: readonly [Texture, Texture] = [
    first,
    cachedTexture("ball-1", () => discoBallPixels(1)),
  ];
  const ballAt = ballPositionFor(layout);
  const cord = new Graphics()
    .rect(ballAt.x - 1, -WALL_H, 2, ballAt.y + WALL_H - 24)
    .fill(COLOR.lilac);
  const ball = sprite(first, ballAt.x, ballAt.y, 0.5, 0.5);
  ball.scale.set(4);
  top.addChild(cord, ball);
  const party = buildParty({ layout, back, glow, top, speakers });
  return {
    root,
    things,
    overlay,
    fx: new SceneFx({
      glowTiles,
      spots,
      beams,
      ball,
      ballFrames,
      party,
      beamColors: [layout.mood.spots[0], layout.mood.spots[1]],
      danceCenter: {
        x: layout.dance.x + layout.dance.w / 2,
        y: layout.dance.y + layout.dance.h / 2,
      },
    }),
  };
}
