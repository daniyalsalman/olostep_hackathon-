import { describe, expect, it } from "vitest";
import { createReportSchema, reportExportQuerySchema } from "./reports";

describe("report validation", () => {
  it("accepts known types and bounded periods", () => {
    expect(createReportSchema.parse({ reportType: "weekly_summary" })).toEqual({
      reportType: "weekly_summary",
    });
    expect(createReportSchema.safeParse({ reportType: "x" }).success).toBe(false);
    expect(createReportSchema.safeParse({ reportType: "action_plan", days: 400 }).success).toBe(
      false,
    );
    expect(reportExportQuerySchema.safeParse({ format: "pdf" }).success).toBe(true);
    expect(reportExportQuerySchema.safeParse({ format: "exe" }).success).toBe(false);
  });
});
