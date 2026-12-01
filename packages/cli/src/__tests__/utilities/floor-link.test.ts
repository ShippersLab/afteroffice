import { describe, expect, it } from "vitest";
import { floorLink } from "../../utilities/floor-link";

describe("floorLink", () => {
  it("builds the link with the floor number and the handle", () => {
    expect(floorLink("https://afteroffice.club", "floor-12", "sleepy-otter-42")).toBe(
      "https://afteroffice.club/?floor=12&agent=sleepy-otter-42",
    );
  });
});
