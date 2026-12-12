import { describe, expect, it } from "vitest";
import { detectRunAlerts, DEFAULT_ALERT_THRESHOLDS } from "./alerts";
import type { MetricObservation } from "./metrics";

let n = 0;
const obs = (
  mentioned: boolean,
  rival: boolean,
  over: Partial<MetricObservation> = {},
): MetricObservation => ({
  id: String(++n),
  status: "success",
  provider: "openai",
  mode: "model_only",
  cohort: "non_branded",
  category: "discovery",
  promptId: "p1",
  promptText: "best dentist",
  runId: null,
  observedAt: "2026-12-01T00:00:00.000Z",
  classified: true,
  target: {
    key: "target",
    name: "Acme",
    mentioned,
    recommendationStatus: mentioned ? "recommended" : "not_mentioned",
    sentiment: "neutral",
    listPosition: null,
  },
  competitors: [
    {
      key: "c1",
      name: "Smile",
      mentioned: rival,
      recommendationStatus: rival ? "recommended" : "not_mentioned",
      sentiment: "neutral",
      listPosition: null,
    },
  ],
  citationDomains: [],
  ...over,
});
const many = (
  k: number,
  mentioned: boolean,
  rival: boolean,
  over: Partial<MetricObservation> = {},
) => Array.from({ length: k }, () => obs(mentioned, rival, over));
const run = (previous: MetricObservation[], current: MetricObservation[], minSample = 20) =>
  detectRunAlerts({
    businessName: "Acme",
    runId: "r2",
    previousRunId: "r1",
    previous,
    current,
    thresholds: { ...DEFAULT_ALERT_THRESHOLDS, minSample },
  });

describe("run alerts", () => {
  it("reports declines and competitor gains above thresholds", () => {
    const types = run(many(20, true, false), many(20, false, true)).map((a) => a.type);
    expect(types).toEqual(
      expect.arrayContaining([
        "visibility_decline",
        "recommendation_decline",
        "competitor_visibility_increase",
        "prompt_omission",
      ]),
    );
  });

  it("ignores small samples and small changes", () => {
    expect(
      run(many(5, true, false), many(5, false, true)).filter((a) => a.type !== "prompt_omission"),
    ).toEqual([]);
    const prev = [...many(19, true, false), ...many(1, false, false)];
    const cur = [...many(18, true, false), ...many(2, false, false)];
    expect(run(prev, cur)).toEqual([]);
  });

  it("never compares across modes or cohorts", () => {
    expect(run(many(20, true, false), many(20, false, true, { mode: "web_grounded" }))).toEqual([]);
  });

  it("dedup keys are stable per run and segment", () => {
    const a = run(many(20, true, false), many(20, false, false));
    const b = run(many(20, true, false), many(20, false, false));
    expect(a.map((x) => x.dedupKey)).toEqual(b.map((x) => x.dedupKey));
  });
});
