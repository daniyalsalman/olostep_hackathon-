import { describe, expect, it } from "vitest";
import {
  buildDiscoveryQueries,
  collectCandidates,
  isNonCompetitorHit,
  nameFromTitle,
  scoreCandidates,
  type DiscoveryQuery,
} from "./candidates";

const q = (query: string, kind: DiscoveryQuery["kind"] = "service"): DiscoveryQuery => ({
  query,
  kind,
});

describe("competitor candidates", () => {
  it("builds de-duplicated queries from services, category and name", () => {
    const queries = buildDiscoveryQueries({
      name: "Acme Dental",
      industry: "Healthcare",
      category: "Dentist",
      country: "US",
      services: ["Implants", "Whitening", "Braces"],
      cities: ["Austin"],
      serviceAreas: [],
    });
    expect(queries.map((x) => x.query)).toEqual([
      "best Implants in Austin",
      "best Whitening in Austin",
      "top Dentist companies in Austin",
      "Acme Dental competitors",
      "Acme Dental alternatives",
    ]);
  });

  it("derives names from titles", () => {
    expect(nameFromTitle("Bright Teeth | Dentist in Austin", "brightteeth.com")).toBe(
      "Bright Teeth",
    );
    expect(nameFromTitle(null, "smile-co.com")).toBe("Smile Co");
  });

  it("requires multiple independent signals and skips directories and known domains", () => {
    const results = [
      {
        query: q("best implants in austin"),
        hits: [
          { url: "https://www.brightteeth.com/", title: "Bright Teeth | Austin" },
          { url: "https://www.yelp.com/biz/x", title: "Yelp" },
          { url: "https://acme.example/", title: "Acme" },
          { url: "https://known.example/", title: "Known" },
        ],
      },
      {
        query: q("top dentist companies in austin", "category"),
        hits: [
          { url: "https://brightteeth.com/implants", title: "Implants - Bright Teeth" },
          { url: "https://once.example/", title: "Once" },
          { url: "https://www.yelp.com/biz/y", title: "Yelp" },
        ],
      },
    ];
    const candidates = collectCandidates(results, {
      ownDomain: "acme.example",
      knownDomains: ["known.example"],
      knownNames: [],
    });
    expect(candidates.map((c) => c.domain).sort()).toEqual(["brightteeth.com", "once.example"]);
    const scored = scoreCandidates(candidates);
    expect(scored).toHaveLength(1);
    expect(scored[0]).toMatchObject({
      name: "Bright Teeth",
      domain: "brightteeth.com",
      confidence: 0.6,
      relationshipType: "direct",
    });
  });

  it("filters unfamiliar directory hosts and listing pages without rejecting ordinary businesses", () => {
    expect(
      isNonCompetitorHit({
        url: "https://austin-directory.example/dentists",
        title: "Dentists in Austin",
      }),
    ).toBe(true);
    expect(
      isNonCompetitorHit({
        url: "https://austinbiz.example/directory/dentists",
        title: "Dentists in Austin",
      }),
    ).toBe(true);
    expect(
      isNonCompetitorHit({
        url: "https://brightteeth.example/",
        title: "Bright Teeth | Dentist in Austin",
      }),
    ).toBe(false);
  });
});
