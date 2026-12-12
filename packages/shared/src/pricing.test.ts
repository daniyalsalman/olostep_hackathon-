import { describe, expect, it } from "vitest";
import { estimateLlmCost, estimateMonitoringRun, estimateOlostepCost } from "./pricing";

describe("pricing", () => {
  it("prices tokens by longest model prefix, with a grounded surcharge", () => {
    const base = estimateLlmCost({
      model: "openai/gpt-4o-mini",
      mode: "model_only",
      inputTokens: 1_000_000,
      outputTokens: 0,
    });
    expect(base).toBeCloseTo(0.15);
    expect(
      estimateLlmCost({
        model: "openai/gpt-4o-mini",
        mode: "web_grounded",
        inputTokens: 0,
        outputTokens: 0,
      }),
    ).toBeCloseTo(0.008);
    expect(
      estimateLlmCost({
        model: "unknown",
        mode: "model_only",
        inputTokens: 1_000_000,
        outputTokens: 0,
      }),
    ).toBe(3);
  });

  it("estimates run volume", () => {
    const r = estimateMonitoringRun({
      prompts: 10,
      providers: [
        { provider: "openai", model: "gpt-4o-mini" },
        { provider: "gemini", model: "gemini-3" },
      ],
      modes: ["model_only", "web_grounded"],
      repetitions: 3,
    });
    expect(r.requests).toBe(120);
    expect(r.estimatedCostUsd).toBeGreaterThan(0.4);
    expect(estimateOlostepCost("search", 2)).toBeCloseTo(0.004);
  });
});
