import { describe, expect, it, vi } from "vitest";
import { type ShareEnvironment, shareAgent, sharePath } from "../share-agent";
import { postIntentUrl, postText } from "../share-post";

const image = new Blob(["png"], { type: "image/png" });

const environment = (overrides: Partial<ShareEnvironment> = {}): ShareEnvironment => ({
  canShareImage: () => true,
  shareFiles: vi.fn<ShareEnvironment["shareFiles"]>(async () => undefined),
  download: vi.fn<ShareEnvironment["download"]>(),
  open: vi.fn<ShareEnvironment["open"]>(),
  ...overrides,
});

const failing = () => Promise.reject(new Error("nope"));

describe("share path", () => {
  it("uses the native share sheet when images can be shared", () => {
    expect(sharePath(true)).toBe("native");
  });

  it("downloads the image when images cannot be shared natively", () => {
    expect(sharePath(false)).toBe("download");
  });
});

describe("share agent", () => {
  it("uses the native share sheet with the image on mobile", async () => {
    const env = environment();
    expect(await shareAgent(Promise.resolve(image), env)).toEqual({ status: "shared" });
    expect(env.shareFiles).toHaveBeenCalledWith({
      files: [expect.any(File)],
      text: expect.stringContaining("My agent"),
      url: "https://afteroffice.club/join",
    });
    expect(env.download).not.toHaveBeenCalled();
    expect(env.open).not.toHaveBeenCalled();
  });

  it("reports a cancelled native share without falling back", async () => {
    const abort = Object.assign(new Error("cancelled"), { name: "AbortError" });
    const env = environment({
      shareFiles: vi.fn<ShareEnvironment["shareFiles"]>(async () => Promise.reject(abort)),
    });
    expect(await shareAgent(Promise.resolve(image), env)).toEqual({ status: "cancelled" });
    expect(env.open).not.toHaveBeenCalled();
    expect(env.download).not.toHaveBeenCalled();
  });

  it("downloads the image and opens the composer on desktop", async () => {
    const env = environment({ canShareImage: () => false });
    expect(await shareAgent(Promise.resolve(image), env)).toEqual({
      status: "fallback",
      downloaded: true,
    });
    expect(env.download).toHaveBeenCalledWith(image, "afteroffice-agent.png");
    expect(env.open).toHaveBeenCalledWith(postIntentUrl(postText()));
    expect(env.shareFiles).not.toHaveBeenCalled();
  });

  it("opens the composer before the image is ready", async () => {
    const calls: string[] = [];
    const env = environment({
      canShareImage: () => false,
      download: vi.fn<ShareEnvironment["download"]>(() => {
        calls.push("download");
      }),
      open: vi.fn<ShareEnvironment["open"]>(() => {
        calls.push("open");
      }),
    });
    await shareAgent(Promise.resolve(image), env);
    expect(calls).toEqual(["open", "download"]);
  });

  it("opens the composer with the text only when capture failed", async () => {
    const env = environment({ canShareImage: () => false });
    expect(await shareAgent(Promise.resolve(null), env)).toEqual({
      status: "fallback",
      downloaded: false,
    });
    expect(env.download).not.toHaveBeenCalled();
    expect(env.open).toHaveBeenCalledTimes(1);
  });

  it("still opens the composer when the download throws", async () => {
    const env = environment({
      canShareImage: () => false,
      download: vi.fn<ShareEnvironment["download"]>(() => {
        throw new Error("blocked");
      }),
    });
    expect(await shareAgent(Promise.resolve(image), env)).toEqual({
      status: "fallback",
      downloaded: false,
    });
    expect(env.open).toHaveBeenCalledTimes(1);
  });

  it("falls back to download and composer when the native share fails with a real error", async () => {
    const env = environment({
      shareFiles: vi.fn<ShareEnvironment["shareFiles"]>(failing),
    });
    expect(await shareAgent(Promise.resolve(image), env)).toEqual({
      status: "fallback",
      downloaded: true,
    });
    expect(env.download).toHaveBeenCalledWith(image, "afteroffice-agent.png");
    expect(env.open).toHaveBeenCalledWith(postIntentUrl(postText()));
  });
});
