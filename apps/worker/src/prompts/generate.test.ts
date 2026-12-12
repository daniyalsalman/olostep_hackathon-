import { describe, expect, it } from "vitest";
import { generatePrompts, isAcceptablePrompt, MAX_PROMPTS, scorePrompt } from "./generate";

const input = {
  business: {
    id: "b",
    name: "Acme Dental",
    industry: "Healthcare",
    category: "Dental clinic",
    country: "PK",
    defaultLanguage: "en",
    serviceAreas: [],
    audience: { customerProblems: ["Tooth pain at night."] },
    deletedAt: null,
  },
  services: ["Implants", "Whitening"],
  products: [],
  cities: ["Islamabad"],
  aliases: [],
  competitors: ["Smile Co"],
};

describe("prompt generation", () => {
  it("covers branded and non-branded cohorts with explainable priorities", () => {
    const out = generatePrompts(input);
    const texts = out.map((p) => p.text);
    expect(texts).toContain("Best implants in Islamabad");
    expect(texts).toContain("Acme Dental vs Smile Co: which is better?");
    expect(texts).toContain("How can I solve tooth pain at night?");
    expect(new Set(out.map((p) => p.cohort))).toEqual(new Set(["branded", "non_branded"]));
    for (const p of out) {
      expect(p.priority).toBeGreaterThanOrEqual(0);
      expect(p.priority).toBeLessThanOrEqual(100);
      expect(p.language).toBe("en");
      expect(p.country).toBe("PK");
    }
    // Sorted by priority; non-branded local service discovery ranks first.
    expect(out[0]).toMatchObject({ cohort: "non_branded", location: "Islamabad" });
    expect(out.length).toBeLessThanOrEqual(MAX_PROMPTS);
  });

  it("de-duplicates case- and space-insensitively", () => {
    const out = generatePrompts({ ...input, services: ["Implants", "implants"] });
    const lower = out.map((p) => p.text.toLowerCase());
    expect(new Set(lower).size).toBe(lower.length);
  });

  it("produces only brand prompts for an empty profile", () => {
    const out = generatePrompts({
      ...input,
      business: { ...input.business, category: null, industry: null, audience: {} },
      services: [],
      cities: [],
      competitors: [],
    });
    expect(out.every((p) => p.cohort === "branded")).toBe(true);
  });

  it("rejects malformed or private prompts and scores consistently", () => {
    expect(isAcceptablePrompt("Best {service} here")).toBe(false);
    expect(isAcceptablePrompt("Email me at a@b.com please")).toBe(false);
    expect(isAcceptablePrompt("Is Nullify Labs any good?")).toBe(true);
    const s = scorePrompt({
      category: "recommendation",
      cohort: "non_branded",
      location: "X",
      serviceName: "Y",
    });
    expect(s.priority).toBe(100);
  });
});
