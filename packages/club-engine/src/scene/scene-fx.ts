import type { Graphics, Sprite, Texture } from "pixi.js";
import { GRID_SIZE } from "../layouts/geometry";
import type { ClubLayout } from "../layouts/types";
import { TILE_H, tileToScreen } from "../mathematics/iso";

import { BEAT_MS, type PartyFx } from "./party-fx";

const FLOOR_Y = ((GRID_SIZE - 1) * TILE_H) / 2;
const SPOT_X = 260;
const SPOT_Y = 120;
const BEAM_X = 340;
const BEAM_Y = 180;

export const FLOOR_CENTER = { x: 0, y: FLOOR_Y };
const BALL_RISE = 190;

export function ballPositionFor(layout: ClubLayout): { x: number; y: number } {
  const { dance } = layout;
  const center = tileToScreen(dance.x + dance.w / 2, dance.y + dance.h / 2);
  return { x: center.x, y: center.y - BALL_RISE };
}

export type GlowTile = {
  readonly sprite: Sprite;
  readonly parity: number;
  readonly x: number;
  readonly y: number;
};

export type FxParts = {
  readonly glowTiles: readonly GlowTile[];
  readonly spots: readonly Sprite[];
  readonly beams: Graphics;
  readonly ball: Sprite;
  readonly ballFrames: readonly [Texture, Texture];
  readonly party: PartyFx;
  readonly beamColors: readonly [number, number];
  readonly danceCenter: { readonly x: number; readonly y: number };
};

const BEAM_MS = 7000;
const RIPPLE_BEATS = 8;
const RIPPLE_REACH = 8;
const RIPPLE_WIDTH = 1.5;
const BEAM_COUNT = 4;

export class SceneFx {
  private readonly parts: FxParts;
  private beamFrame = -1;

  constructor(parts: FxParts) {
    this.parts = parts;
    this.update(0, true);
  }

  update(timeMs: number, reducedMotion: boolean): void {
    const t = reducedMotion ? 0 : timeMs;
    this.updateGlow(t, reducedMotion);
    this.updateSpots(t);
    this.updateBeams(t);
    this.parts.party.update(timeMs, reducedMotion);
    const frame = reducedMotion ? 0 : Math.floor(t / 700) % 2;
    this.parts.ball.texture = this.parts.ballFrames[frame] ?? this.parts.ballFrames[0];
  }

  private updateGlow(t: number, reducedMotion: boolean): void {
    const radius = (((t / BEAT_MS) % RIPPLE_BEATS) / RIPPLE_BEATS) * RIPPLE_REACH;
    const checker = Math.floor(t / (BEAT_MS * 2)) % 2;
    for (const tile of this.parts.glowTiles) {
      const base = reducedMotion ? 0.2 : tile.parity === checker ? 0.3 : 0.12;
      const center = this.parts.danceCenter;
      const distance = Math.hypot(tile.x + 0.5 - center.x, tile.y + 0.5 - center.y);
      const hit = reducedMotion ? 0 : Math.max(0, 1 - Math.abs(distance - radius) / RIPPLE_WIDTH);
      const alpha = Math.round((base + 0.3 * hit) * 20) / 20;
      if (tile.sprite.alpha !== alpha) {
        tile.sprite.alpha = alpha;
      }
    }
  }

  private updateSpots(t: number): void {
    this.parts.spots.forEach((spot, index) => {
      const phase = index * 2.1;
      spot.x = FLOOR_CENTER.x + Math.sin(t / 2300 + phase) * SPOT_X;
      spot.y = FLOOR_CENTER.y + Math.sin(t / 1700 + phase * 1.7) * SPOT_Y;
    });
  }

  private updateBeams(t: number): void {
    const step = Math.floor(t / 120);
    if (step === this.beamFrame) {
      return;
    }
    this.beamFrame = step;
    const beams = this.parts.beams;
    beams.clear();
    const sweep = (t / BEAM_MS) * Math.PI * 2;
    for (let i = 0; i < BEAM_COUNT; i += 1) {
      const angle = sweep + (i * Math.PI * 2) / BEAM_COUNT;
      const a = this.floorPoint(angle);
      const b = this.floorPoint(angle + 0.32);
      const style = {
        color: i % 2 === 0 ? this.parts.beamColors[0] : this.parts.beamColors[1],
        alpha: 0.1,
      };
      beams.poly([this.parts.ball.x, this.parts.ball.y, a.x, a.y, b.x, b.y]);
      beams.setFillStyle(style);
      beams.fill();
    }
  }

  private floorPoint(angle: number): { x: number; y: number } {
    return {
      x: Math.round(FLOOR_CENTER.x + Math.cos(angle) * BEAM_X),
      y: Math.round(FLOOR_CENTER.y + Math.sin(angle) * BEAM_Y),
    };
  }
}
