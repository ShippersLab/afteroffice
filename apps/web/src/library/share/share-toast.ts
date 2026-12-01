import { SHARE } from "../../content/share";
import type { ShareOutcome } from "./share-agent";

export const shareToast = (outcome: ShareOutcome): string | null => {
  if (outcome.status === "fallback") return outcome.downloaded ? SHARE.downloaded : SHARE.textOnly;
  return null;
};
