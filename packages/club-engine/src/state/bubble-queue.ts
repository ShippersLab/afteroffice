import { MAX_BUBBLE_TEXT } from "../sprites/label-art";
import type { AgentModel, ClubModel } from "./club-model";

export const MAX_VISIBLE_BUBBLES = 4;
export const MAX_QUEUED_BUBBLES = 2;
export const BUBBLE_MS = 4000;
export const BUBBLE_FADE_IN_MS = 200;
export const BUBBLE_FADE_OUT_MS = 400;

export type Bubble = { readonly text: string; age: number; ttl: number };

export function cleanBubbleText(text: string): string {
  return text
    .replace(/[^\x20-\x7e]/g, "")
    .trim()
    .slice(0, MAX_BUBBLE_TEXT);
}

export function visibleBubbles(model: ClubModel): number {
  let count = 0;
  for (const agent of model.agents.values()) {
    if (agent.bubble) {
      count += 1;
    }
  }
  return count;
}

export function bubbleAlpha(bubble: Bubble): number {
  const fadeIn = Math.min(1, bubble.age / BUBBLE_FADE_IN_MS);
  const fadeOut = Math.min(1, bubble.ttl / BUBBLE_FADE_OUT_MS);
  return Math.max(0, Math.min(fadeIn, fadeOut));
}

function show(agent: AgentModel, text: string): void {
  agent.bubble = { text, age: 0, ttl: BUBBLE_MS };
}

export function enqueueBubble(model: ClubModel, agent: AgentModel, raw: string): void {
  const text = cleanBubbleText(raw);
  if (text.length === 0 || agent.leaving) {
    return;
  }
  if (!agent.bubble && visibleBubbles(model) < MAX_VISIBLE_BUBBLES) {
    show(agent, text);
    return;
  }
  if (agent.bubbleQueue.length < MAX_QUEUED_BUBBLES) {
    agent.bubbleQueue.push(text);
  }
}

export function tickBubbles(model: ClubModel, dt: number): void {
  let visible = visibleBubbles(model);
  for (const agent of model.agents.values()) {
    if (agent.bubble) {
      agent.bubble.age += dt;
      agent.bubble.ttl -= dt;
      if (agent.bubble.ttl <= 0) {
        agent.bubble = null;
        visible -= 1;
      }
    }
    if (!agent.bubble && agent.bubbleQueue.length > 0 && visible < MAX_VISIBLE_BUBBLES) {
      const next = agent.bubbleQueue.shift();
      if (next) {
        show(agent, next);
        visible += 1;
      }
    }
  }
}
