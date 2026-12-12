import type { StrategistInput } from "@avp/database";
import { describe, expect, it } from "vitest";
import { analyzeStrategistEvidence } from "./analyzers";

function input(overrides: Partial<StrategistInput> = {}): StrategistInput {
  const base: StrategistInput = {
    job: { id: "job-current", status: "queued", initiatedBy: "user-1" },
    business: {
      id: "business-1",
      name: "Acme Dental",
      website: "https://acme.example",
      category: "dentist",
    },
    verifiedAliases: ["Acme Dental", "Acme Dentistry"],
    verifiedDomains: ["acme.example"],
    services: [{ name: "dentistry", description: "Family dental care" }],
    products: [],
    competitors: [
      {
        id: "competitor-1",
        name: "Rival Dental",
        aliases: ["Rival Dentistry"],
        domain: "rival.example",
      },
    ],
    observations: [],
  };
  return { ...base, ...overrides };
}

function observation(overrides: Partial<StrategistInput["observations"][number]> = {}) {
  const time = new Date("2026-12-01T00:00:00Z");
  return {
    id: "observation-1",
    jobId: "job-1",
    promptId: "prompt-1",
    promptVersion: 1,
    provider: "openai",
    model: "test-model",
    mode: "model_only",
    answerText: "Rival Dental is a strong choice for family dentistry.",
    citations: [],
    searchUsed: false,
    groundingUsed: false,
    observedAt: time,
    promptText: "Best family dentist in Austin",
    promptCategory: "recommendation",
    promptServiceName: "family dentistry",
    promptCohort: "non_branded",
    currentPromptVersion: 1,
    ...overrides,
  } satisfies StrategistInput["observations"][number];
}

describe("strategist evidence analyzers", () => {
  it("requires the gap in separate jobs and links each supporting response", () => {
    const first = observation({ id: "o1", jobId: "j1" });
    const duplicateWithinRun = observation({ id: "o2", jobId: "j1", provider: "gemini" });
    const second = observation({ id: "o3", jobId: "j2", provider: "anthropic" });
    const result = analyzeStrategistEvidence(
      input({ observations: [first, duplicateWithinRun, second] }),
    );
    expect(result.candidates).toHaveLength(1);
    expect(result.candidates[0]).toMatchObject({
      category: "competitive_gap",
      observedFact: expect.stringContaining("2 successful answers"),
      priority: "medium",
      confidence: 0.59,
    });
    expect(result.candidates[0]?.evidence.map((item) => item.observationId)).toEqual(["o1", "o3"]);
  });

  it("does not turn one run, a branded prompt, or a target mention into a gap", () => {
    const oneRun = [
      observation({ id: "o1", jobId: "j1" }),
      observation({ id: "o2", jobId: "j1", provider: "gemini" }),
    ];
    expect(analyzeStrategistEvidence(input({ observations: oneRun })).candidates).toHaveLength(0);
    expect(
      analyzeStrategistEvidence(
        input({
          observations: [
            observation({ id: "o1", jobId: "j1", answerText: "Rival Dental is a choice." }),
            observation({
              id: "o2",
              jobId: "j2",
              answerText: "Acme Dentistry is another good option.",
            }),
          ],
        }),
      ).candidates,
    ).toHaveLength(0);
    expect(
      analyzeStrategistEvidence(
        input({
          observations: [
            observation({ id: "o1", jobId: "j1", promptCohort: "branded" }),
            observation({ id: "o2", jobId: "j2", promptCohort: "branded" }),
          ],
        }),
      ).candidates,
    ).toHaveLength(0);
  });

  it("flags repeated competitor-domain citations only when the verified business domain is absent", () => {
    const result = analyzeStrategistEvidence(
      input({
        observations: [
          observation({
            id: "o1",
            jobId: "j1",
            mode: "web_grounded",
            groundingUsed: true,
            citations: [{ url: "https://www.rival.example/about" }],
          }),
          observation({
            id: "o2",
            jobId: "j2",
            provider: "gemini",
            mode: "web_grounded",
            searchUsed: true,
            citations: [
              { url: "https://news.example/rival" },
              { url: "https://rival.example/services" },
            ],
          }),
        ],
      }),
    );
    expect(result.candidates.map((item) => item.category)).toContain("citations");

    const targetCited = analyzeStrategistEvidence(
      input({
        observations: [
          observation({
            id: "o1",
            jobId: "j1",
            mode: "web_grounded",
            groundingUsed: true,
            citations: [
              { url: "https://www.rival.example/about" },
              { url: "https://blog.acme.example/page" },
            ],
          }),
          observation({
            id: "o2",
            jobId: "j2",
            mode: "web_grounded",
            groundingUsed: true,
            citations: [{ url: "https://rival.example/services" }],
          }),
        ],
      }),
    );
    expect(targetCited.candidates.map((item) => item.category)).not.toContain("citations");
  });
});
