import { type Container, Graphics, Sprite, type Texture } from "pixi.js";
import { EQUALIZER_U } from "../layouts/geometry";
import type { ClubLayout } from "../layouts/types";
import { tileToScreen } from "../mathematics/iso";
import { COLOR } from "../sprites/palette";
import { scaled } from "../sprites/pixels";
import { cachedTexture } from "../sprites/textures";
import { discPixels, glowTile } from "./floor-art";
import { dotPixels, EQ_FRAMES, EQ_H, equalizerPixels } from "./party-art";
import { PartyFx } from "./party-fx";
import { FLOOR_CENTER } from "./scene-fx";

const SPARKLE_COUNT = 22;
const EQ_LIFT = 100;
const EQ_SCALE = 3;

export type PartyLayers = {
  readonly layout: ClubLayout;
  readonly back: Container;
  readonly glow: Container;
  readonly top: Container;
  readonly speakers: readonly { readonly x: number; readonly y: number }[];
};

function placed(texture: Texture, x: number, y: number): Sprite {
  const result = new Sprite(texture);
  result.anchor.set(0.5);
  result.position.set(Math.round(x), Math.round(y));
  return result;
}

function buildEqualizer(back: Container, u: number): { sprite: Sprite; frames: Texture[] } {
  const frames = Array.from({ length: EQ_FRAMES }, (_, index) =>
    cachedTexture(`eq-${index}`, () => scaled(equalizerPixels(index), EQ_SCALE, -0.5)),
  );
  const first = frames[0];
  if (!first) {
    throw new Error("Equalizer frames missing");
  }
  const sprite = placed(first, -u * 40, u * 20 - EQ_LIFT - (EQ_H * EQ_SCALE) / 2);
  back.addChild(sprite);
  return { sprite, frames };
}

function buildSpeakerPulses(glow: Container, speakers: PartyLayers["speakers"]): Sprite[] {
  const cone = cachedTexture("speaker-pulse", () => discPixels(14, 9, COLOR.strobe));
  return speakers.map((speaker) => {
    const pulse = placed(cone, speaker.x + 20, speaker.y + 38);
    pulse.tint = COLOR.cyan;
    pulse.blendMode = "add";
    glow.addChild(pulse);
    return pulse;
  });
}

function buildBarGlow(glow: Container, layout: ClubLayout): Sprite[] {
  const color = layout.mood.barGlow;
  const texture = cachedTexture(`glow-${color.toString(16)}`, () => glowTile(color));
  return layout.barGlow.map((tile) => {
    const origin = tileToScreen(tile.x, tile.y);
    const sprite = new Sprite(texture);
    sprite.anchor.set(0.5, 0);
    sprite.position.set(origin.x, origin.y);
    sprite.blendMode = "add";
    glow.addChild(sprite);
    return sprite;
  });
}

function buildSparkles(top: Container): Sprite[] {
  const dot = cachedTexture("dot", dotPixels);
  return Array.from({ length: SPARKLE_COUNT }, () => {
    const sparkle = new Sprite(dot);
    sparkle.anchor.set(0.5);
    sparkle.scale.set(3);
    top.addChild(sparkle);
    return sparkle;
  });
}

export function buildParty(layers: PartyLayers): PartyFx {
  const trim = new Graphics();
  layers.back.addChild(trim);
  const equalizer =
    layers.layout.wall === "speakers"
      ? buildEqualizer(layers.back, layers.layout.equalizerU ?? EQUALIZER_U)
      : null;
  return new PartyFx({
    equalizer: equalizer?.sprite ?? null,
    equalizerFrames: equalizer?.frames ?? [],
    trimColors: layers.layout.mood.trim,
    trim,
    speakerPulses: buildSpeakerPulses(layers.glow, layers.speakers),
    barGlow: buildBarGlow(layers.glow, layers.layout),
    sparkles: buildSparkles(layers.top),
    sparkleOrigin: { x: FLOOR_CENTER.x, y: FLOOR_CENTER.y + 90 },
  });
}
