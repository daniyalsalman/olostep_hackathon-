import { describe, expect, it } from "vitest";
import { createCompetitorSchema, updateCompetitorSchema } from "./competitors";

describe("competitor schemas", () => {
  it("normalizes websites and applies defaults", () => {
    expect(createCompetitorSchema.parse({ name: " Smile ", website: "smile.com" })).toEqual({
      name: "Smile",
      website: "https://smile.com",
      aliases: [],
      relationshipType: "direct",
    });
  });
  it("rejects empty updates and unknown statuses", () => {
    expect(updateCompetitorSchema.safeParse({}).success).toBe(false);
    expect(updateCompetitorSchema.safeParse({ status: "maybe" }).success).toBe(false);
    expect(updateCompetitorSchema.parse({ status: "approved" })).toEqual({ status: "approved" });
  });
});
