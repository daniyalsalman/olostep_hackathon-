import type { ClassificationContext } from "@avp/database";
import { describe, expect, it } from "vitest";
import { classifyObservation, listPositionAt, normalizeCitationUrl } from "./classify";

const ctx: ClassificationContext = {
  target: {
    name: "Acme Dental",
    website: "https://www.acmedental.com",
    aliases: [
      { alias: "Acme Dental Clinic", verified: true },
      { alias: "ADC", verified: true },
    ],
    domains: [],
  },
  competitors: [
    {
      id: "11111111-1111-1111-1111-111111111111",
      name: "Smile Co",
      domain: "smileco.com",
      aliases: [],
    },
    { id: "22222222-2222-2222-2222-222222222222", name: "Bright Teeth", domain: null, aliases: [] },
  ],
};

const entity = (answer: string, name: string) =>
  classifyObservation(answer, [], ctx).entities.find((e) => e.entityName === name)!;

describe("deterministic classifier", () => {
  it("recommends from explicit wording and numbered list position", () => {
    const answer =
      "Top dentists in Austin:\n1. Smile Co - a great option for families.\n2. Acme Dental - highly rated for implants.\n";
    const target = entity(answer, "Acme Dental");
    expect(target).toMatchObject({
      mentioned: true,
      matchLevel: "exact",
      recommendationStatus: "recommended",
      listPosition: 2,
      sentiment: "positive",
    });
    expect(target.excerpt).toContain("Acme Dental");
    expect(target.reason).toMatch(/highly rated/);
  });

  it("separates shortlisted, neutral, negative and not mentioned", () => {
    expect(
      entity("Options:\n- Acme Dental\n- Smile Co\n", "Acme Dental").recommendationStatus,
    ).toBe("shortlisted");
    expect(entity("Acme Dental is located downtown.", "Acme Dental").recommendationStatus).toBe(
      "neutral_mention",
    );
    const neg = entity("Some patients report complaints about Acme Dental billing.", "Acme Dental");
    expect(neg).toMatchObject({ recommendationStatus: "negative_mention", sentiment: "negative" });
    expect(entity("Smile Co is good.", "Bright Teeth")).toMatchObject({
      mentioned: false,
      recommendationStatus: "not_mentioned",
      sentiment: "unknown",
    });
  });

  it("does not assign positions from paragraph order", () => {
    const answer = "Smile Co is popular.\n\nAcme Dental is another option.";
    expect(entity(answer, "Acme Dental").listPosition).toBeNull();
    expect(listPositionAt("1) Acme", 3)).toEqual({ numbered: 1, bulleted: false });
  });

  it("matches domains and aliases, and flags short aliases as ambiguous", () => {
    expect(entity("Visit acmedental.com for details.", "Acme Dental").matchLevel).toBe("exact");
    expect(entity("Acme Dental Clinic offers implants", "Acme Dental").matchLevel).toBe("exact");
    expect(entity("ADC offers implants.", "Acme Dental")).toMatchObject({
      matchLevel: "ambiguous",
      mentioned: false,
      recommendationStatus: "ambiguous",
    });
    // Word boundaries: no match inside longer words.
    expect(entity("The Acme Dentally brand", "Acme Dental").mentioned).toBe(false);
  });

  it("normalizes, de-duplicates and categorizes citations", () => {
    const { citations } = classifyObservation(
      "",
      [
        { url: "https://www.acmedental.com/about?utm_source=x#team", title: "About" },
        { url: "https://acmedental.com/about" },
        { url: "https://blog.smileco.com/post" },
        { url: "https://www.yelp.com/biz/acme" },
        { url: "not a url" },
      ],
      ctx,
    );
    expect(citations.map((c) => [c.domain, c.sourceType, c.position])).toEqual([
      ["acmedental.com", "business", 1],
      ["blog.smileco.com", "competitor", 2],
      ["yelp.com", "third_party", 3],
    ]);
    expect(normalizeCitationUrl("http://WWW.X.com/a/?gclid=1")).toBe("https://x.com/a");
  });
});
