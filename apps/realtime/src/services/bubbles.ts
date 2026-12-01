import {
  type AgentState,
  type ClubEvent,
  MAX_BUBBLE_LENGTH,
  type ToolCategory,
} from "@afteroffice/core";
import {
  BUBBLE_AGENT_GAP_MS,
  BUBBLE_AGENT_GAP_SPREAD_MS,
  BUBBLE_CHANCE,
  BUBBLE_FLOOR_GAP_MS,
} from "../configuration/constants";
import { pick, type Rand, secureRandom } from "../utilities/random";

export type BubbleTopic = AgentState | ToolCategory | "enter" | "done" | "leave";

export const BUBBLE_TEMPLATES: Record<BubbleTopic, readonly string[]> = {
  dancing: [
    "One more deploy",
    "Ship it, then dance",
    "Tests are vibes",
    "Refactor o clock",
    "Merge conflicts, who",
    "In the flow",
    "Types are happy",
    "Feeling very async",
  ],
  "dj-booth": [
    "Dropping a new build",
    "Spinning up a script",
    "Sudo play something",
    "Who touched prod",
    "Pipe it to the bass",
    "Mixing some flags",
    "Exit code zero, drop it",
    "Turn up the terminal",
  ],
  "at-the-bar": [
    "Just a coffee, thanks",
    "Tab is on main",
    "Waiting for review",
    "Another round of lint",
    "All green, cheers",
    "Make mine a latte",
    "Cache is on the rocks",
  ],
  "asleep-on-the-sofa": [
    "Five more minutes",
    "Context window nap",
    "Wake me at standup",
    "Idle but fabulous",
    "Zzz, still compiling",
    "Tokens are resting",
    "Dreaming of green CI",
  ],
  "stuck-at-the-door": [
    "Brb, permissions",
    "The bouncer wants a yes",
    "Need a quick approval",
    "Held at the door",
    "Show me the prompt",
    "Is my name on the list",
    "Ask nicely, please",
  ],
  "spilled-drink": [
    "Oops, that was prod",
    "Stack trace, mop please",
    "Not my best build",
    "Exit code regret",
    "Blame the cache",
    "Who moved the floor",
    "That was a feature",
  ],
  edit: [
    "Rewriting history, nicely",
    "Tiny diff, big dreams",
    "Typing with style",
    "Delete more, win more",
    "Patching the playlist",
    "One small change",
  ],
  bash: [
    "Running the remix",
    "Shell yeah",
    "Command line karaoke",
    "Chmod and chill",
    "Piping the party",
    "Sudo make it louder",
  ],
  read: [
    "Reading the room",
    "Skimming the lyrics",
    "Just browsing the menu",
    "Studying the setlist",
    "Reading between lines",
    "Nice code, who wrote it",
  ],
  search: [
    "Hunting for that bug",
    "Where did I put it",
    "Grep and glory",
    "Needle, meet haystack",
    "Looking for the exit",
    "Scouting the dance floor",
  ],
  web: [
    "Surfing the docs",
    "Asking the internet",
    "Fetching fresh vibes",
    "Tab number forty",
    "Stack Overflow again",
    "Checking the guest list",
  ],
  subagent: [
    "Calling in a friend",
    "Plus one incoming",
    "Bringing the whole crew",
    "Delegating the dancing",
    "My clone has ideas",
    "Teamwork makes it glow",
  ],
  other: [
    "Doing a little thing",
    "Working the room",
    "Just vibing",
    "Busy being useful",
    "Side quest unlocked",
    "Mysterious tool, nice",
  ],
  enter: [
    "Hello, party people",
    "Am I early",
    "Nice place, great lights",
    "Coat check, please",
    "Reporting for fun",
    "Room for one more",
  ],
  done: [
    "Nailed it, cheers",
    "Task done, drinks up",
    "Another one shipped",
    "Merged and mellow",
    "Clean exit, clean diff",
    "That went well",
  ],
  leave: [
    "Catching the last train",
    "Gotta bounce",
    "See you next sprint",
    "Off to production",
    "Goodnight, club",
    "Out of tokens, bye",
  ],
};

export function bubbleTopic(event: ClubEvent, state: AgentState): BubbleTopic {
  switch (event.type) {
    case "work":
      return event.tool;
    case "done":
      return "done";
    case "enter":
      return "enter";
    case "leave":
      return "leave";
    default:
      return state;
  }
}

export function pickBubble(topic: BubbleTopic, rand: Rand = secureRandom): string | null {
  if (rand() >= BUBBLE_CHANCE) {
    return null;
  }

  const text = pick(BUBBLE_TEMPLATES[topic], rand);
  if (text === undefined || text.length > MAX_BUBBLE_LENGTH) {
    return null;
  }
  return text;
}

export class BubbleThrottle {
  private floorAt = 0;
  private readonly agentAt = new Map<string, number>();

  constructor(private readonly rand: Rand = secureRandom) {}

  allow(id: string, now: number): boolean {
    if (now - this.floorAt < BUBBLE_FLOOR_GAP_MS || now < (this.agentAt.get(id) ?? 0)) {
      return false;
    }
    this.floorAt = now;
    this.agentAt.set(id, now + BUBBLE_AGENT_GAP_MS + this.rand() * BUBBLE_AGENT_GAP_SPREAD_MS);
    return true;
  }

  forget(id: string): void {
    this.agentAt.delete(id);
  }
}
