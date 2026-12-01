import { describe, expect, it } from "vitest";
import { isAllowedClubUrl } from "../../storage/url-policy";

describe("isAllowedClubUrl", () => {
  it("allows https anywhere", () => {
    expect(isAllowedClubUrl("https://api.afteroffice.club")).toBe(true);
  });

  it("allows http only for localhost and 127.0.0.1", () => {
    expect(isAllowedClubUrl("http://127.0.0.1:8787")).toBe(true);
    expect(isAllowedClubUrl("http://localhost:8787")).toBe(true);
    expect(isAllowedClubUrl("http://example.com")).toBe(false);
    expect(isAllowedClubUrl("http://192.168.0.5:8787")).toBe(false);
    expect(isAllowedClubUrl("http://127.0.0.1.evil.test")).toBe(false);
  });

  it("refuses other schemes and malformed values", () => {
    expect(isAllowedClubUrl("ftp://api.afteroffice.club")).toBe(false);
    expect(isAllowedClubUrl("not a url")).toBe(false);
    expect(isAllowedClubUrl("")).toBe(false);
  });
});
