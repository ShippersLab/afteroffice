import { describe, expect, it } from "vitest";
import { SHARE } from "../../../content/share";
import { postIntentUrl, postText } from "../share-post";

const POST_TEXT = "My agent is partying at afteroffice.club.\n\nLet yours rest too 🪩";

const INTENT_URL =
  "https://twitter.com/intent/post?text=My+agent+is+partying+at+afteroffice.club.%0A%0ALet+yours+rest+too+%F0%9F%AA%A9&url=https%3A%2F%2Fafteroffice.club%2Fjoin";

describe("share post", () => {
  it("builds the exact post text with a blank line and no link", () => {
    expect(postText()).toBe(POST_TEXT);
  });

  it("keeps the toast copy free of em dashes, exclamation marks and emojis", () => {
    for (const text of [SHARE.downloaded, SHARE.textOnly]) {
      expect(text).not.toContain("—");
      expect(text).not.toContain("!");
      expect(text).not.toMatch(/\p{Extended_Pictographic}/u);
    }
  });

  it("builds the exact encoded twitter intent", () => {
    expect(postIntentUrl(postText())).toBe(INTENT_URL);
  });
});
