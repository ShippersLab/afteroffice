import type { PointData } from "pixi.js";
import { easeOutCubic } from "../mathematics/zoom";

export const FOLLOW_ZOOM = 2.25;
export const FOLLOW_TWEEN_MS = 400;
export const FOLLOW_SMOOTH_MS = 120;
export const FOLLOW_LIFT_RATIO = 0.2;

export type FollowView = { readonly zoom: number; readonly x: number; readonly y: number };
type Mode = "idle" | "follow" | "release";

export type FollowViewport = {
  readonly scale: { readonly x: number; set(zoom: number): unknown };
  readonly center: PointData;
  readonly screenHeight: number;
  moveCenter(x: number, y: number): unknown;
};

export type FollowTicker = {
  add(listener: (time: { readonly deltaMS: number }) => void): unknown;
  remove(listener: (time: { readonly deltaMS: number }) => void): unknown;
};

export type FollowCamera = {
  start(anchor: () => PointData | null): void;
  release(): void;
  stop(): void;
  dispose(): void;
};

export function followGoal(anchor: PointData, screenHeight: number): FollowView {
  return {
    zoom: FOLLOW_ZOOM,
    x: anchor.x,
    y: anchor.y + (screenHeight * FOLLOW_LIFT_RATIO) / FOLLOW_ZOOM,
  };
}

export function createFollowCamera(
  viewport: FollowViewport,
  ticker: FollowTicker,
  reducedMotion: boolean,
): FollowCamera {
  const duration = reducedMotion ? 0 : FOLLOW_TWEEN_MS;
  const read = (): FollowView => ({
    zoom: viewport.scale.x,
    x: viewport.center.x,
    y: viewport.center.y,
  });
  let mode: Mode = "idle";
  let anchor: (() => PointData | null) | undefined;
  let home: FollowView | undefined;
  let from: FollowView = read();
  let elapsed = 0;

  const apply = (view: FollowView): void => {
    viewport.scale.set(view.zoom);
    viewport.moveCenter(view.x, view.y);
  };

  const goal = (): FollowView | undefined => {
    if (mode === "release") {
      return home;
    }
    const point = anchor?.();
    return point ? followGoal(point, viewport.screenHeight) : undefined;
  };

  const onTick = (time: { readonly deltaMS: number }): void => {
    if (mode === "idle") {
      return;
    }
    const target = goal();
    if (!target) {
      return;
    }
    elapsed = Math.min(duration, elapsed + time.deltaMS);
    if (mode === "release" && elapsed >= duration) {
      apply(target);
      mode = "idle";
      home = undefined;
      return;
    }
    const settling = elapsed < duration;
    const base = settling ? from : read();
    const blend = settling
      ? easeOutCubic(elapsed / duration)
      : 1 - Math.exp(-time.deltaMS / FOLLOW_SMOOTH_MS);
    apply({
      zoom: base.zoom + (target.zoom - base.zoom) * blend,
      x: base.x + (target.x - base.x) * blend,
      y: base.y + (target.y - base.y) * blend,
    });
  };
  ticker.add(onTick);

  return {
    start(next) {
      home ??= read();
      from = read();
      elapsed = 0;
      anchor = next;
      mode = "follow";
    },
    release() {
      if (mode !== "follow" || !home) {
        return;
      }
      from = read();
      elapsed = 0;
      anchor = undefined;
      mode = "release";
    },
    stop() {
      mode = "idle";
      anchor = undefined;
      home = undefined;
    },
    dispose() {
      ticker.remove(onTick);
      mode = "idle";
      anchor = undefined;
      home = undefined;
    },
  };
}
