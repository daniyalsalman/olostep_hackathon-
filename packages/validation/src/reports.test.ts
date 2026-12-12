import { describe, expect, it } from "vitest";
import {
  createReportScheduleSchema,
  createReportSchema,
  reportExportQuerySchema,
  updateReportScheduleSchema,
} from "./reports";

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

  it("validates schedule cadence and enablement", () => {
    expect(
      createReportScheduleSchema.parse({ reportType: "weekly_summary", frequency: "weekly" }),
    ).toEqual({ reportType: "weekly_summary", frequency: "weekly" });
    expect(
      createReportScheduleSchema.safeParse({ reportType: "weekly_summary", frequency: "daily" })
        .success,
    ).toBe(false);
    expect(
      createReportScheduleSchema.safeParse({ reportType: "nope", frequency: "weekly" }).success,
    ).toBe(false);
    expect(updateReportScheduleSchema.parse({ enabled: false })).toEqual({ enabled: false });
    expect(updateReportScheduleSchema.safeParse({}).success).toBe(false);
  });
});
