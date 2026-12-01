import { describe, expect, it } from "vitest";
import { SHARE } from "../../../content/share";
import { shareToast } from "../share-toast";

describe("share toast", () => {
  it("confirms the download and asks to attach it", () => {
    expect(shareToast({ status: "fallback", downloaded: true })).toBe(
      "Image downloaded. Attach it to the post.",
    );
  });

  it("explains the text only fallback when no image was made", () => {
    expect(shareToast({ status: "fallback", downloaded: false })).toBe(SHARE.textOnly);
  });

  it("stays silent when the share sheet is shared or cancelled", () => {
    expect(shareToast({ status: "shared" })).toBeNull();
    expect(shareToast({ status: "cancelled" })).toBeNull();
  });
});
