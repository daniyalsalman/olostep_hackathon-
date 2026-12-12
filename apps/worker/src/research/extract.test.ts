import { describe, expect, it } from "vitest";
import { extractSocialProfiles, normalizeUrl, sameSiteUrls, selectKeyPages } from "./extract";

describe("research extraction", () => {
  it("normalizes URLs", () => {
    expect(normalizeUrl("https://a.example/about/?utm_source=x#top")).toBe(
      "https://a.example/about",
    );
    expect(normalizeUrl("https://a.example")).toBe("https://a.example/");
    expect(normalizeUrl("mailto:x@a.example")).toBeNull();
  });

  it("keeps only same-site URLs, ignoring www", () => {
    expect(
      sameSiteUrls("https://www.acme.example", [
        "https://acme.example/about",
        "https://www.acme.example/about/",
        "https://other.example/",
        "not a url",
      ]),
    ).toEqual(["https://acme.example/about", "https://www.acme.example/about"]);
  });

  it("selects the homepage then key pages by priority", () => {
    const urls = [
      "https://acme.example/blog/post-1",
      "https://acme.example/contact",
      "https://acme.example/about-us",
      "https://acme.example/services/cleaning",
      "https://acme.example/services",
    ];
    expect(selectKeyPages("https://acme.example", urls, 4)).toEqual([
      "https://acme.example/",
      "https://acme.example/about-us",
      "https://acme.example/services",
      "https://acme.example/contact",
    ]);
  });

  it("extracts canonical social profiles and skips share links", () => {
    expect(
      extractSocialProfiles([
        "https://www.linkedin.com/company/acme/about/",
        "https://twitter.com/acme",
        "https://twitter.com/intent/tweet?url=x",
        "https://www.facebook.com/sharer.php?u=x",
        "https://m.facebook.com/acmedental/",
        "https://www.youtube.com/@acme",
        "https://instagram.com/p/abc",
      ]),
    ).toEqual([
      "https://linkedin.com/company/acme",
      "https://twitter.com/acme",
      "https://facebook.com/acmedental",
      "https://youtube.com/@acme",
    ]);
  });
});
