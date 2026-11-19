import { describe, expect, it } from "vitest";
import { minimumOffer, OFFER_INCREMENT, sponsorEmailHref } from "../sponsor-email";

describe("minimumOffer", () => {
  it("rounds up to the next increment", () => {
    expect(minimumOffer(10001)).toBe(10100);
    expect(minimumOffer(5000)).toBe(5000);
    expect(minimumOffer(10100)).toBe(10100);
  });
});

describe("sponsorEmailHref", () => {
  it("builds a mailto to the sponsors address with the amount and placement", () => {
    const href = sponsorEmailHref("Billboard", 10100);
    expect(href.startsWith("mailto:afteroffice@shipperslab.tech?")).toBe(true);
    expect(href).toContain("subject=");
    expect(href).toContain("body=");
    const decoded = decodeURIComponent(href);
    expect(decoded).toContain("$10.100 por el Billboard");
    expect(decoded).toContain("Marca:");
    expect(decoded).toContain("Sitio:");
    expect(decoded).toContain("Logo: adjunto");
  });

  it("keeps the increment constant at one hundred", () => {
    expect(OFFER_INCREMENT).toBe(100);
  });
});
