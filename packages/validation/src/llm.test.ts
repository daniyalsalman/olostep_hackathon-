import { describe, expect, it } from "vitest";
import { requestPromptObservationsSchema } from "./llm";

const base = {
  promptIds: ["00000000-0000-4000-8000-000000000001"],
  providers: ["openai"],
  modes: ["model_only"],
  idempotencyKey: "00000000-0000-4000-8000-000000000002",
};

describe("prompt observation request schema", () => {
  it("accepts a bounded request and requires a stable idempotency key", () => {
    expect(requestPromptObservationsSchema.parse(base)).toMatchObject({ providers: ["openai"] });
    expect(
      requestPromptObservationsSchema.safeParse({ ...base, idempotencyKey: undefined }).success,
    ).toBe(false);
  });

  it("rejects unsupported providers, duplicates and oversized matrices", () => {
    expect(
      requestPromptObservationsSchema.safeParse({ ...base, providers: ["perplexity"] }).success,
    ).toBe(false);
    expect(
      requestPromptObservationsSchema.safeParse({ ...base, providers: ["openai", "openai"] })
        .success,
    ).toBe(false);
    const promptIds = Array.from(
      { length: 30 },
      (_, index) => `00000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
    );
    expect(
      requestPromptObservationsSchema.safeParse({
        ...base,
        promptIds,
        providers: ["openai", "gemini"],
        modes: ["model_only", "web_grounded"],
      }).success,
    ).toBe(false);
  });
});
