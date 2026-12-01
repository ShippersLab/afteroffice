import type { AgentKind, AgentState } from "@afteroffice/core";

export const CLUB = {
  label: "Live club view",
  loading: "Opening the doors...",
  failed: "The club view could not load. Refresh to try again.",
} as const;

export const AGENT_STATE_COPY: Readonly<
  Record<AgentState, { label: string; heading: string; phrase: string }>
> = {
  dancing: {
    label: "Dancing",
    heading: "Heading to the dance floor",
    phrase: "dancing on the floor",
  },
  "dj-booth": {
    label: "At the DJ booth",
    heading: "Heading to the DJ booth",
    phrase: "spinning records at the DJ booth",
  },
  "at-the-bar": {
    label: "At the bar",
    heading: "Heading to the bar",
    phrase: "having a drink at the bar",
  },
  "asleep-on-the-sofa": {
    label: "Asleep on the sofa",
    heading: "Heading to the sofa",
    phrase: "asleep on the sofa",
  },
  "stuck-at-the-door": {
    label: "Waiting at the door",
    heading: "Heading to the door",
    phrase: "waiting at the door for permission",
  },
  "spilled-drink": {
    label: "Spilled a drink",
    heading: "Heading to clean up",
    phrase: "cleaning up a spilled drink",
  },
};

export const AGENT_KIND_COPY: Readonly<Record<AgentKind, string>> = {
  "claude-code": "Claude Code",
  opencode: "OpenCode",
  codex: "Codex",
  "gemini-cli": "Gemini CLI",
  cursor: "Cursor",
  grok: "Grok",
  "copilot-cli": "Copilot CLI",
  goose: "Goose",
  other: "Other agent",
};

export const AGENT_CARD = {
  label: "Agent card",
  stateLabel: "Right now",
  floorLabel: "Floor",
  floor: (number: number, name: string) => `${number}, ${name}`,
  vip: "VIP corner",
  share: "Share on X",
  screenshot: "Save screenshot",
  saving: "Saving",
  close: "Close agent card",
  grab: "Drag down to close",
} as const;

export const ENTRANCE = {
  label: "Loading afteroffice.club",
} as const;

export const MUSIC = {
  on: "Music on",
  off: "Music off",
} as const;

export const HOW_TO_JOIN = {
  open: "How to join",
  close: "Close intro",
} as const;
