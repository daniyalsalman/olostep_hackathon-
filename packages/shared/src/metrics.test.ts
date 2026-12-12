import { describe, expect, it } from "vitest";
import {
  competitorMetrics,
  computeMetrics,
  promptPerformance,
  topCitedDomains,
  type EntityResult,
  type MetricObservation,
} from "./metrics";

const ent = (over: Partial<EntityResult>): EntityResult => ({
  key: "target",
  name: "Acme",
  mentioned: false,
  recommendationStatus: "not_mentioned",
  sentiment: "unknown",
  listPosition: null,
  ...over,
});
let i = 0;
const obs = (
  target: Partial<EntityResult>,
  extra: Partial<MetricObservation> = {},
): MetricObservation => ({
  id: `o${i++}`,
  status: "success",
  provider: "openai",
  mode: "model_only",
  cohort: "non_branded",
  category: "discovery",
  promptId: "p1",
  promptText: "Best dentist",
  runId: "r1",
  observedAt: "2026-12-01T00:00:00Z",
  classified: true,
  target: ent(target),
  competitors: [],
  citationDomains: [],
  ...extra,
});

const rival = (
  mentioned: boolean,
  status: EntityResult["recommendationStatus"] = mentioned ? "recommended" : "not_mentioned",
) => ent({ key: "c1", name: "Smile", mentioned, recommendationStatus: status });

describe("visibility metrics", () => {
  const rows = [
    obs(
      {
        mentioned: true,
        recommendationStatus: "recommended",
        sentiment: "positive",
        listPosition: 1,
      },
      { competitors: [rival(true)] },
    ),
    obs(
      {
        mentioned: true,
        recommendationStatus: "shortlisted",
        sentiment: "neutral",
        listPosition: 4,
      },
      { competitors: [rival(true)] },
    ),
    obs({ mentioned: false }, { competitors: [rival(true)] }),
    obs({ mentioned: false }, { competitors: [rival(false)] }),
    obs({}, { status: "failed", target: null }),
    obs({}, { classified: false }),
  ];

  it("excludes failed and unclassified responses from denominators", () => {
    const m = computeMetrics(rows);
    expect(m.sample).toMatchObject({ valid: 4, failed: 1, unclassified: 1, small: true });
    expect(m.mentionRate).toEqual({ value: 0.5, count: 2, sample: 4 });
    expect(m.recommendationRate.value).toBe(0.25);
    expect(m.shortlistRate.value).toBe(0.25);
    // 2 target mentions of 5 tracked mentions.
    expect(m.shareOfVoice).toEqual({ value: 0.4, count: 2, sample: 5 });
    expect(m.topThreePresence.count).toBe(1);
    expect(m.averagePosition).toEqual({ value: 2.5, sample: 2 });
    expect(m.sentiment).toMatchObject({ positive: 1, neutral: 1, sample: 2 });
    expect(m.citationCoverage.targetDomain.sample).toBe(0);
  });

  it("measures competitors on the same responses, with overlap", () => {
    const [c] = competitorMetrics(rows);
    expect(c).toMatchObject({ name: "Smile" });
    expect(c!.mentionRate.value).toBe(0.75);
    expect(c!.overlap.value).toBe(0.5);
    expect(c!.shareOfVoice.value).toBe(0.6);
  });

  it("computes citation coverage on web-grounded responses only", () => {
    const m = computeMetrics([
      obs(
        { mentioned: true },
        { mode: "web_grounded", citationDomains: [{ domain: "acme.com", sourceType: "business" }] },
      ),
      obs(
        {},
        {
          mode: "web_grounded",
          citationDomains: [{ domain: "yelp.com", sourceType: "third_party" }],
        },
      ),
      obs(
        {},
        { mode: "model_only", citationDomains: [{ domain: "acme.com", sourceType: "business" }] },
      ),
    ]);
    expect(m.citationCoverage.targetDomain).toEqual({ value: 0.5, count: 1, sample: 2 });
    expect(m.citationCoverage.anyCitation.value).toBe(1);
    expect(topCitedDomains(rows)).toEqual([]);
  });

  it("ranks prompts with the weakest visibility first", () => {
    const perf = promptPerformance([
      ...rows,
      obs({ mentioned: true }, { promptId: "p2", promptText: "Other" }),
    ]);
    expect(perf.map((p) => p.promptId)).toEqual(["p1", "p2"]);
    expect(perf[0]!.competitorsMentioned).toEqual([{ name: "Smile", count: 3 }]);
  });
});
