import type { StrategistInput } from "@avp/database";
import { describe, expect, it } from "vitest";
import { analyzeStrategistEvidence } from "./analyzers";

function input(observations: StrategistInput["observations"]): StrategistInput {
  return {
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
    observations,
  };
}

function observation(
  id: string,
  runId: string,
  overrides: Partial<StrategistInput["observations"][number]> = {},
) {
  return {
    id,
    status: "success",
    provider: "openai",
    mode: "model_only",
    runId,
    observedAt: `2026-12-0${id.at(-1)}T00:00:00.000Z`,
    classified: true,
    target: {
      key: "target",
      name: "Acme Dental",
      matchLevel: "not_matched",
      mentioned: false,
      recommendationStatus: "not_mentioned",
      sentiment: "unknown",
      listPosition: null,
    },
    competitors: [
      {
        key: "competitor-1",
        name: "Rival Dental",
        matchLevel: "exact",
        mentioned: true,
        recommendationStatus: "recommended",
        sentiment: "positive",
        listPosition: 1,
      },
    ],
    citationDomains: [],
    promptId: "prompt-1",
    promptText: "Best family dentist in Austin",
    cohort: "non_branded",
    category: "recommendation",
    ...overrides,
  } satisfies StrategistInput["observations"][number];
}

describe("strategist metric-backed evidence analyzers", () => {
  it("finds a repeated discovery gap from completed-run metrics and links classified answers", () => {
    const result = analyzeStrategistEvidence(
      input([
        observation("obs-1", "run-1"),
        observation("obs-2", "run-1"),
        observation("obs-3", "run-2"),
        observation("obs-4", "run-3", {
          competitors: [
            {
              key: "competitor-1",
              name: "Rival Dental",
              matchLevel: "exact",
              mentioned: true,
              recommendationStatus: "neutral_mention",
              sentiment: "neutral",
              listPosition: null,
            },
          ],
        }),
      ]),
    );

    expect(result.candidates).toHaveLength(1);
    expect(result.candidates[0]).toMatchObject({
      category: "competitive_gap",
      observedFact: expect.stringContaining("75%"),
      priority: "medium",
    });
    expect(result.candidates[0]?.evidence.map((item) => item.observationId)).toEqual([
      "obs-3",
      "obs-2",
    ]);
  });

  it("does not combine providers or modes to meet the independent-run gate", () => {
    const result = analyzeStrategistEvidence(
      input([
        observation("obs-1", "run-1", { provider: "openai" }),
        observation("obs-2", "run-2", { provider: "gemini" }),
        observation("obs-3", "run-3", { mode: "web_grounded" }),
      ]),
    );
    expect(result.candidates).toHaveLength(0);
  });

  it("rejects low-contrast metrics, single-run evidence, ambiguous target labels and unclassified rows", () => {
    const lowContrast = [
      observation("obs-1", "run-1"),
      observation("obs-2", "run-2", {
        target: {
          key: "target",
          name: "Acme Dental",
          matchLevel: "exact",
          mentioned: true,
          recommendationStatus: "recommended",
          sentiment: "positive",
          listPosition: 2,
        },
      }),
      observation("obs-3", "run-3", {
        target: {
          key: "target",
          name: "Acme Dental",
          matchLevel: "exact",
          mentioned: true,
          recommendationStatus: "recommended",
          sentiment: "positive",
          listPosition: 2,
        },
      }),
      observation("obs-4", "run-4"),
    ];
    expect(analyzeStrategistEvidence(input(lowContrast)).candidates).toHaveLength(0);

    expect(
      analyzeStrategistEvidence(
        input([
          observation("obs-1", "run-1"),
          observation("obs-2", "run-1"),
          observation("obs-3", "run-1"),
        ]),
      ).candidates,
    ).toHaveLength(0);

    expect(
      analyzeStrategistEvidence(
        input([
          observation("obs-1", "run-1", {
            target: {
              key: "target",
              name: "Acme Dental",
              matchLevel: "ambiguous",
              mentioned: false,
              recommendationStatus: "ambiguous",
              sentiment: "unknown",
              listPosition: null,
            },
          }),
          observation("obs-2", "run-2", { classified: false }),
        ]),
      ).candidates,
    ).toHaveLength(0);
  });

  it("finds citation gaps from normalized source classifications and target citation coverage", () => {
    const result = analyzeStrategistEvidence(
      input([
        observation("obs-1", "run-1", {
          mode: "web_grounded",
          citationDomains: [
            { domain: "rival.example", sourceType: "competitor", competitorId: "competitor-1" },
          ],
        }),
        observation("obs-2", "run-2", {
          mode: "web_grounded",
          citationDomains: [
            { domain: "rival.example", sourceType: "competitor", competitorId: "competitor-1" },
          ],
        }),
        observation("obs-3", "run-3", {
          mode: "web_grounded",
          citationDomains: [
            { domain: "rival.example", sourceType: "competitor", competitorId: "competitor-1" },
            { domain: "acme.example", sourceType: "business", competitorId: null },
          ],
        }),
        observation("obs-4", "run-4", {
          mode: "web_grounded",
          competitors: [],
        }),
      ]),
    );
    const citation = result.candidates.find((item) => item.category === "citations");
    expect(citation).toBeDefined();
    expect(citation?.evidence.map((item) => item.observationId)).toEqual(["obs-2", "obs-1"]);
    expect(citation?.observedFact).toContain("75%");
  });
});
