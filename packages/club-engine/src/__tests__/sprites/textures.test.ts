import { describe, expect, it } from "vitest";
import { Pixels } from "../../sprites/pixels";
import { cachedTexture, destroyCachedTextures } from "../../sprites/textures";

describe("texture cache", () => {
  it("returns the same texture for the same variant and builds it once", () => {
    let builds = 0;
    const build = (): Pixels => {
      builds += 1;
      return Pixels.fromGrid(["o"], { o: 0xffffff });
    };
    const first = cachedTexture("test-variant", build);
    const second = cachedTexture("test-variant", build);
    expect(second).toBe(first);
    expect(builds).toBe(1);
    destroyCachedTextures();
  });
});
