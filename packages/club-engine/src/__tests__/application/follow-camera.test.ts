import { describe, expect, it } from "vitest";
import {
  createFollowCamera,
  FOLLOW_ZOOM,
  type FollowTicker,
  type FollowViewport,
  followGoal,
} from "../../application/follow-camera";

type Listener = (time: { readonly deltaMS: number }) => void;

function fakeViewport(zoom: number, x: number, y: number, screenHeight: number) {
  const state = { zoom, x, y };
  const viewport: FollowViewport = {
    scale: {
      get x() {
        return state.zoom;
      },
      set: (next: number) => {
        state.zoom = next;
      },
    },
    get center() {
      return { x: state.x, y: state.y };
    },
    screenHeight,
    moveCenter: (nextX: number, nextY: number) => {
      state.x = nextX;
      state.y = nextY;
    },
  };
  return { viewport, state };
}

function fakeTicker() {
  const listeners = new Set<Listener>();
  const ticker: FollowTicker = {
    add: (listener) => listeners.add(listener),
    remove: (listener) => listeners.delete(listener),
  };
  const run = (frames: number, deltaMS = 16) => {
    for (let frame = 0; frame < frames; frame++) {
      for (const listener of listeners) listener({ deltaMS });
    }
  };
  return { ticker, run, count: () => listeners.size };
}

describe("followGoal", () => {
  it("lifts the target below the anchor so the agent sits above the drawer", () => {
    expect(followGoal({ x: 10, y: 20 }, 900)).toEqual({
      zoom: FOLLOW_ZOOM,
      x: 10,
      y: 20 + (900 * 0.2) / FOLLOW_ZOOM,
    });
  });
});

describe("createFollowCamera", () => {
  it("zooms in and settles on the agent", () => {
    const { viewport, state } = fakeViewport(1, 500, 300, 800);
    const { ticker, run } = fakeTicker();
    const camera = createFollowCamera(viewport, ticker, false);

    camera.start(() => ({ x: 1000, y: 600 }));
    run(12);
    expect(state.zoom).toBeGreaterThan(1);
    expect(state.zoom).toBeLessThan(FOLLOW_ZOOM);

    run(200);
    expect(state.zoom).toBeCloseTo(FOLLOW_ZOOM, 3);
    expect(state.x).toBeCloseTo(1000, 3);
    expect(state.y).toBeCloseTo(600 + (800 * 0.2) / FOLLOW_ZOOM, 3);
  });

  it("follows a moving anchor", () => {
    const { viewport, state } = fakeViewport(1, 500, 300, 800);
    const { ticker, run } = fakeTicker();
    const camera = createFollowCamera(viewport, ticker, false);
    let anchor = { x: 100, y: 100 };

    camera.start(() => anchor);
    run(60);
    anchor = { x: 400, y: 100 };
    run(120);
    expect(state.x).toBeCloseTo(400, 1);
  });

  it("zooms back to the previous view on release", () => {
    const { viewport, state } = fakeViewport(1, 500, 300, 800);
    const { ticker, run } = fakeTicker();
    const camera = createFollowCamera(viewport, ticker, false);

    camera.start(() => ({ x: 1000, y: 600 }));
    run(120);
    camera.release();
    run(25);
    expect(state).toEqual({ zoom: 1, x: 500, y: 300 });
  });

  it("stops without a tween and keeps the current view", () => {
    const { viewport, state } = fakeViewport(1, 500, 300, 800);
    const { ticker, run, count } = fakeTicker();
    const camera = createFollowCamera(viewport, ticker, false);

    camera.start(() => ({ x: 1000, y: 600 }));
    run(60);
    camera.stop();
    const frozen = { ...state };
    run(60);
    expect(state).toEqual(frozen);
    expect(count()).toBe(1);
  });

  it("removes its ticker listener on dispose", () => {
    const { viewport } = fakeViewport(1, 500, 300, 800);
    const { ticker, count } = fakeTicker();
    const camera = createFollowCamera(viewport, ticker, false);

    camera.start(() => ({ x: 1, y: 1 }));
    camera.dispose();
    expect(count()).toBe(0);
  });
});
