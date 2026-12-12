import { describe, expect, it } from "vitest";
import { createPromptSchema, promptStatusBatchSchema, updatePromptSchema } from "./prompts";

describe("prompt schemas", () => {
  it("applies defaults and normalizes country", () => {
    expect(
      createPromptSchema.parse({
        text: " Best dentist ",
        category: "discovery",
        cohort: "non_branded",
        country: "pk",
      }),
    ).toMatchObject({
      text: "Best dentist",
      language: "en",
      priority: 50,
      status: "approved",
      country: "PK",
    });
  });
  it("rejects bad input", () => {
    expect(
      createPromptSchema.safeParse({ text: "x", category: "discovery", cohort: "branded" }).success,
    ).toBe(false);
    expect(
      createPromptSchema.safeParse({ text: "Valid text", category: "nope", cohort: "branded" })
        .success,
    ).toBe(false);
    expect(updatePromptSchema.safeParse({}).success).toBe(false);
    expect(promptStatusBatchSchema.safeParse({ promptIds: [] }).success).toBe(false);
  });
});
