import { describe, expect, it } from "vitest";
import { appearanceFor } from "../../agents/agent-appearance";

const IDS = Array.from({ length: 200 }, (_, index) => `agent${index.toString(36)}xyz`);

describe("agent appearance", () => {
  it("maps the same id to the same look", () => {
    expect(appearanceFor("sleepy-otter-42")).toEqual(appearanceFor("sleepy-otter-42"));
  });

  it("keeps the same look for an id at two different times", () => {
    for (const id of IDS.slice(0, 40)) {
      const first = appearanceFor(id);
      const later = appearanceFor(id);
      expect(later).toEqual(first);
    }
  });

  it("usually gives different ids different looks", () => {
    const looks = new Set(IDS.map((id) => JSON.stringify(appearanceFor(id))));
    expect(looks.size).toBeGreaterThan(IDS.length / 2);
  });
});
