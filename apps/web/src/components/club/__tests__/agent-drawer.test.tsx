import type { SelectedAgent } from "@afteroffice/club-engine";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AGENT_CARD } from "../../../content/club";
import { AgentDrawer } from "../agent-drawer";

const base: SelectedAgent = {
  id: "abcdefghij12",
  handle: "sleepy-otter-42",
  kind: "claude-code",
  state: "at-the-bar",
  vip: false,
  walking: false,
};

const render = (agent: SelectedAgent): string =>
  renderToStaticMarkup(
    <AgentDrawer
      agent={agent}
      capture={async () => null}
      floor={1}
      onClose={() => undefined}
      onScreenshot={async () => undefined}
    />,
  );

const badge = `>${AGENT_CARD.vip}</span>`;

describe("AgentDrawer VIP badge", () => {
  it("shows the amber badge for a VIP agent", () => {
    const html = render({ ...base, vip: true });
    expect(html).toContain(badge);
    expect(html).toContain("text-amber");
  });

  it("hides the badge for a non-VIP agent", () => {
    const html = render(base);
    expect(html).not.toContain(badge);
  });
});
