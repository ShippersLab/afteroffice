import type { Container } from "pixi.js";
import { Sprite } from "pixi.js";
import { createRng, hashString } from "../mathematics/rng";
import { emotePixels } from "../sprites/moment-art";
import { cachedTexture } from "../sprites/textures";
import type { ClubModel } from "../state/club-model";
import { EMOTE_MS, EmotePool, emoteWish, MAX_EMOTES } from "./emotes";
import { feetPosition } from "./movement";

const EMOTE_SCALE = 3;
const HEAD_OFFSET = 60;

export class EmoteLayer {
  private readonly pool = new EmotePool();
  private readonly sprites: Sprite[] = [];
  private readonly nextAt = new Map<string, number>();
  private readonly rng = createRng(hashString("emotes"));

  constructor(parent: Container) {
    for (let index = 0; index < MAX_EMOTES; index += 1) {
      const sprite = new Sprite();
      sprite.anchor.set(0.5, 1);
      sprite.scale.set(EMOTE_SCALE);
      sprite.visible = false;
      sprite.eventMode = "none";
      this.sprites.push(sprite);
      parent.addChild(sprite);
    }
  }

  sync(model: ClubModel, timeMs: number, dt: number, reducedMotion: boolean): void {
    if (reducedMotion) {
      this.clear();
      return;
    }
    for (const id of this.nextAt.keys()) {
      if (!model.agents.has(id)) {
        this.nextAt.delete(id);
      }
    }
    for (const agent of model.agents.values()) {
      if ((this.nextAt.get(agent.id) ?? 0) > timeMs) {
        continue;
      }
      const wish = emoteWish(agent, this.rng);
      if (!wish) {
        continue;
      }
      this.nextAt.set(agent.id, timeMs + wish.gap);
      const feet = feetPosition(agent);
      for (let count = 0; count < wish.burst; count += 1) {
        this.pool.spawn(wish.kind, feet.x + this.rng.range(-8, 8), feet.y - HEAD_OFFSET, this.rng);
      }
    }
    this.pool.step(dt);
    this.pool.items.forEach((item, index) => {
      const sprite = this.sprites[index];
      if (!sprite) {
        return;
      }
      sprite.visible = item.active;
      if (item.active) {
        sprite.texture = cachedTexture(`emote-${item.kind}`, () => emotePixels(item.kind));
        sprite.position.set(Math.round(item.x), Math.round(item.y));
        sprite.alpha = 1 - item.age / EMOTE_MS;
      }
    });
  }

  clear(): void {
    for (const item of this.pool.items) {
      item.active = false;
    }
    for (const sprite of this.sprites) {
      sprite.visible = false;
    }
  }

  destroy(): void {
    for (const sprite of this.sprites) {
      sprite.destroy();
    }
    this.sprites.length = 0;
  }
}
