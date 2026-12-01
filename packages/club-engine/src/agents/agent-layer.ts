import type { Container } from "pixi.js";
import { type ClubModel, isListed } from "../state/club-model";
import { AgentView, type AgentViewHandlers } from "./agent-view";

export class AgentLayer {
  private readonly things: Container;
  private readonly overlay: Container;
  private readonly active = new Map<string, AgentView>();
  private readonly pool: AgentView[] = [];
  private readonly handlers: AgentViewHandlers;
  private hoveredId = "";
  private selectedId = "";

  constructor(things: Container, overlay: Container, handlers: AgentViewHandlers) {
    this.things = things;
    this.overlay = overlay;
    this.handlers = handlers;
  }

  setHovered(id: string): void {
    this.hoveredId = id;
  }

  setSelected(id: string): void {
    this.selectedId = id;
  }

  positionOf(id: string): { x: number; y: number } | null {
    const view = this.active.get(id);
    return view ? { x: view.body.x, y: view.body.y } : null;
  }

  sync(model: ClubModel, timeMs: number, reducedMotion: boolean): void {
    for (const [id, view] of this.active) {
      if (!model.agents.has(id)) {
        view.release();
        this.active.delete(id);
        this.pool.push(view);
      }
    }
    for (const agent of model.agents.values()) {
      let view = this.active.get(agent.id);
      if (!view) {
        view = this.acquire();
        view.bind(agent);
        this.active.set(agent.id, view);
      }
      view.hovered = agent.id === this.hoveredId && isListed(agent);
      view.selected = agent.id === this.selectedId && isListed(agent);
      view.update(agent, timeMs, reducedMotion);
    }
  }

  destroy(): void {
    for (const view of [...this.active.values(), ...this.pool]) {
      view.destroy();
    }
    this.active.clear();
    this.pool.length = 0;
  }

  private acquire(): AgentView {
    const reused = this.pool.pop();
    if (reused) {
      return reused;
    }
    const view = new AgentView(this.handlers);
    this.things.addChild(view.body);
    this.overlay.addChild(view.label, view.bubble, view.badge);
    return view;
  }
}
