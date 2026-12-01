import { SHARE } from "../../content/share";

export const postText = (): string => SHARE.line;

export const postIntentUrl = (text: string): string =>
  `https://twitter.com/intent/post?${new URLSearchParams({ text, url: SHARE.url })}`;
