import type { AgentKind, AgentState, LiveMessage } from "@afteroffice/core";
import { Application, type PointData, type Ticker } from "pixi.js";
import "pixi.js/unsafe-eval";
import { AgentLayer } from "../agents/agent-layer";
import { EmoteLayer } from "../agents/emote-layer";
import { layoutForRoom, MAIN_LAYOUT } from "../layouts/catalog";
import type { ClubLayout } from "../layouts/types";
import { buildScene, type ClubScene } from "../scene/scene-builder";
import { loadSponsorLogos } from "../scene/sponsor-logo";
import { COLOR } from "../sprites/palette";
import { releaseTextures, retainTextures } from "../sprites/textures";
import { applyMessage, createModel, isListed, tickModel } from "../state/club-model";
import { captureClub } from "./capture";
import { createFollowCamera } from "./follow-camera";
import { createViewport, WORLD_ORIGIN } from "./viewport";

export type SelectedAgent = {
  readonly id: string;
  readonly handle: string;
  readonly kind: AgentKind;
  readonly state: AgentState;
  readonly vip: boolean;
  readonly walking: boolean;
};

export type ClubView = {
  apply(message: LiveMessage): void;
  clearSelection(): void;
  selectHandle(handle: string): void;
  capture(): Promise<Blob | null>;
  destroy(): void;
};

export type MountClubOptions = {
  reducedMotion?: boolean;
  onNavigate?: (href: string) => void;
  onSelectAgent?: (agent: SelectedAgent | null) => void;
};

const MAX_FRAME_MS = 100;

export async function mountClub(
  host: HTMLElement,
  options: MountClubOptions = {},
): Promise<ClubView> {
  const reducedMotion = options.reducedMotion === true;
  const app = new Application();
  await app.init({
    resizeTo: host,
    background: COLOR.ink,
    antialias: false,
    roundPixels: true,
    autoDensity: true,
    resolution: Math.max(1, Math.round(globalThis.devicePixelRatio || 1)),
    sharedTicker: true,
  });
  host.appendChild(app.canvas);

  // The HUD and intro are pointer-events-auto siblings of the canvas host, so
  // lock the whole club root against page pan, pinch and overscroll gestures.
  const wheelScope = host.parentElement ?? host;
  const restoreScrollStyles = [...new Set([host, wheelScope])].map((element) => {
    const touchAction = element.style.touchAction;
    const overscrollBehavior = element.style.overscrollBehavior;
    element.style.touchAction = "none";
    element.style.overscrollBehavior = "none";
    return () => {
      element.style.touchAction = touchAction;
      element.style.overscrollBehavior = overscrollBehavior;
    };
  });

  retainTextures();
  const { viewport, dispose } = createViewport(app, reducedMotion, wheelScope, {
    onDrag: () => follow.release(),
    onZoom: () => follow.stop(),
  });
  const follow = createFollowCamera(viewport, app.ticker, reducedMotion);
  const logos = await loadSponsorLogos();
  let model = createModel(MAIN_LAYOUT);
  let hoveredId = "";
  let selectedId = "";
  let selectedKey = "";
  let pendingHandle = "";
  const anchorOf = (id: string): PointData | null => {
    const local = layer.positionOf(id);
    return local ? { x: local.x + scene.root.x, y: local.y + scene.root.y } : null;
  };
  const select = (id: string): void => {
    selectedId = id;
    selectedKey = "";
    layer.setSelected(id);
    if (id === "") {
      follow.release();
      return;
    }
    follow.start(() => anchorOf(id));
  };
  const handlers = {
    hover: (id: string, over: boolean): void => {
      hoveredId = over ? id : hoveredId === id ? "" : hoveredId;
      layer.setHovered(hoveredId);
    },
    select: (id: string): void => {
      if (selectedId === id) {
        select("");
        options.onSelectAgent?.(null);
        return;
      }
      select(id);
    },
  };
  const stage = (
    layout: ClubLayout,
  ): { scene: ClubScene; layer: AgentLayer; emotes: EmoteLayer } => {
    const built = buildScene(layout, options.onNavigate, logos);
    built.root.position.set(WORLD_ORIGIN.x, WORLD_ORIGIN.y);
    viewport.addChild(built.root);
    return {
      scene: built,
      layer: new AgentLayer(built.things, built.overlay, handlers),
      emotes: new EmoteLayer(built.overlay),
    };
  };
  const first = stage(MAIN_LAYOUT);
  let scene = first.scene;
  let layer = first.layer;
  let emotes = first.emotes;
  app.stage.addChild(viewport);
  let clock = 0;
  let destroyed = false;

  const switchLayout = (layout: ClubLayout): void => {
    emotes.destroy();
    layer.destroy();
    viewport.removeChild(scene.root);
    scene.root.destroy({ children: true });
    const next = stage(layout);
    scene = next.scene;
    layer = next.layer;
    emotes = next.emotes;
    model = createModel(layout);
    hoveredId = "";
    if (selectedId !== "") {
      select("");
      options.onSelectAgent?.(null);
    }
  };

  const announceSelection = (): void => {
    if (pendingHandle !== "") {
      const target = [...model.agents.values()].find(
        (candidate) => candidate.handle === pendingHandle && isListed(candidate),
      );
      if (target) {
        pendingHandle = "";
        select(target.id);
      }
    }
    if (selectedId === "") {
      return;
    }
    const agent = model.agents.get(selectedId);
    if (!agent || agent.leaving) {
      select("");
      options.onSelectAgent?.(null);
      return;
    }
    const walking = agent.path.length > 0;
    const key = `${agent.handle}|${agent.shown}|${agent.vip}|${walking}`;
    if (key !== selectedKey) {
      selectedKey = key;
      options.onSelectAgent?.({
        id: agent.id,
        handle: agent.handle,
        kind: agent.kind,
        state: agent.shown,
        vip: agent.vip,
        walking,
      });
    }
  };

  const onTick = (ticker: Ticker): void => {
    const dt = Math.min(ticker.deltaMS, MAX_FRAME_MS);
    clock += dt;
    tickModel(model, dt);
    scene.fx.update(clock, reducedMotion);
    layer.sync(model, clock, reducedMotion);
    emotes.sync(model, clock, dt, reducedMotion);
    announceSelection();
  };
  app.ticker.add(onTick);

  return {
    apply(message) {
      if (destroyed) {
        return;
      }
      if (message.type === "snapshot") {
        const layout = layoutForRoom(message.roomId);
        if (layout.id !== model.layout.id) {
          switchLayout(layout);
        }
      }
      applyMessage(model, message);
    },
    clearSelection() {
      select("");
    },
    selectHandle(handle) {
      pendingHandle = handle;
    },
    capture: () => {
      const subject = layer.positionOf(selectedId);
      return subject ? captureClub(app, scene.root, subject) : Promise.resolve(null);
    },
    destroy() {
      if (destroyed) {
        return;
      }
      destroyed = true;
      app.ticker.remove(onTick);
      follow.dispose();
      dispose();
      for (const restoreScrollStyle of restoreScrollStyles) {
        restoreScrollStyle();
      }
      emotes.destroy();
      layer.destroy();
      app.destroy({ removeView: true, releaseGlobalResources: true }, { children: true });
      releaseTextures();
    },
  };
}
