import { describe, expect, it } from "vitest";
import type { MetricObservation } from "./metrics";
import { buildReportSnapshot, reportToCsv } from "./reports";

let n = 0;
const obs = (over: Partial<MetricObservation> = {}): MetricObservation => ({
  id: String(++n),
  status: "success",
  provider: "openai",
  mode: "model_only",
  cohort: "non_branded",
  category: "discovery",
  promptId: "p1",
  promptText: "=best dentist",
  runId: null,
  observedAt: "2026-12-01T00:00:00.000Z",
  classified: true,
  target: {
    key: "target",
    name: "Acme",
    mentioned: true,
    recommendationStatus: "recommended",
    sentiment: "positive",
    listPosition: 1,
  },
  competitors: [
    {
      key: "c1",
      name: "Smile, Co",
      mentioned: true,
      recommendationStatus: "shortlisted",
      sentiment: "neutral",
      listPosition: 2,
    },
  ],
  citationDomains: [{ domain: "yelp.example", sourceType: "third_party" }],
  ...over,
});
const base = {
  business: { name: "Acme", website: null, category: null, country: null },
  periodStart: "2026-11-01T00:00:00.000Z",
  periodEnd: "2026-12-01T00:00:00.000Z",
  generatedAt: "2026-12-01T00:00:00.000Z",
  recommendations: [],
};

describe("report snapshot", () => {
  it("keeps modes and cohorts as separate segments with sample sizes", () => {
    const s = buildReportSnapshot({
      ...base,
      type: "visibility_audit",
      observations: [
        obs(),
        obs({ mode: "web_grounded" }),
        obs({ cohort: "branded" }),
        obs({ status: "failed" }),
      ],
    });
    expect(s.segments.map((g) => `${g.mode}/${g.cohort}`)).toEqual([
      "model_only/branded",
      "model_only/non_branded",
      "web_grounded/non_branded",
    ]);
    expect(s.methodology.observations).toMatchObject({ total: 4, valid: 3, failed: 1 });
    expect(s.limitations[0]).toMatch(/directional/);
    expect(s.recommendations).toEqual([]);
    expect(s.segments[0]!.platforms).toHaveLength(1);
  });

  it("includes only the sections of its type", () => {
    const s = buildReportSnapshot({ ...base, type: "citation_analysis", observations: [obs()] });
    expect(s.segments[0]!.citations?.[0]?.domain).toBe("yelp.example");
    expect(s.segments[0]!.prompts).toBeUndefined();
    expect(s.recommendations).toBeUndefined();
  });

  it("states an empty period plainly", () => {
    const s = buildReportSnapshot({ ...base, type: "weekly_summary", observations: [] });
    expect(s.executiveSummary[0]).toMatch(/No monitoring observations/);
  });

  it("exports escaped CSV without formula injection", () => {
    const csv = reportToCsv(
      buildReportSnapshot({ ...base, type: "visibility_audit", observations: [obs()] }),
    );
    expect(csv.split("\n")[0]).toBe("mode,cohort,scope,subject,metric,value,count,sample");
    expect(csv).toContain('"Smile, Co"');
    expect(csv).toContain("'=best dentist");
    expect(csv).not.toMatch(/,=best/);
  });
});
