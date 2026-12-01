import { SHARE } from "../../content/share";
import { postIntentUrl, postText } from "./share-post";

export type ShareEnvironment = {
  canShareImage(): boolean;
  shareFiles(data: { files: File[]; text: string; url: string }): Promise<void>;
  download(blob: Blob, name: string): void;
  open(url: string): void;
};

export type ShareOutcome =
  | { status: "shared" }
  | { status: "cancelled" }
  | { status: "fallback"; downloaded: boolean };

export type SharePath = "native" | "download";

export const sharePath = (canShareImage: boolean): SharePath =>
  canShareImage ? "native" : "download";

const attempt = async (step: () => void | Promise<void>): Promise<boolean> => {
  try {
    await step();
    return true;
  } catch {
    return false;
  }
};

const isAbort = (error: unknown): boolean =>
  typeof error === "object" && error !== null && "name" in error && error.name === "AbortError";

const downloadImage = (image: Blob | null, environment: ShareEnvironment): Promise<boolean> =>
  image ? attempt(() => environment.download(image, SHARE.fileName)) : Promise.resolve(false);

const shareNatively = async (
  image: Blob | null,
  environment: ShareEnvironment,
): Promise<ShareOutcome | null> => {
  if (!image) return null;
  try {
    const file = new File([image], SHARE.fileName, { type: "image/png" });
    await environment.shareFiles({ files: [file], text: SHARE.line, url: SHARE.url });
    return { status: "shared" };
  } catch (error) {
    return isAbort(error) ? { status: "cancelled" } : null;
  }
};

export const shareAgent = async (
  capture: Promise<Blob | null>,
  environment: ShareEnvironment,
): Promise<ShareOutcome> => {
  if (sharePath(environment.canShareImage()) === "download") {
    environment.open(postIntentUrl(postText()));
    return { status: "fallback", downloaded: await downloadImage(await capture, environment) };
  }

  const image = await capture;
  const shared = await shareNatively(image, environment);
  if (shared) return shared;

  environment.open(postIntentUrl(postText()));
  return { status: "fallback", downloaded: await downloadImage(image, environment) };
};
