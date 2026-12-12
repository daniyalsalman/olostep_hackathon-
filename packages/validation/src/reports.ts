import { REPORT_SCHEDULE_FREQUENCIES, REPORT_TYPES } from "@avp/shared";
import { z } from "zod";

export const createReportSchema = z.object({
  reportType: z.enum(REPORT_TYPES),
  /** Monitoring period ending now. Defaults to the report type's standard period. */
  days: z.number().int().min(1).max(365).optional(),
});
export type CreateReportInput = z.infer<typeof createReportSchema>;

/** One schedule per report type: re-posting a type updates its cadence and re-enables it. */
export const createReportScheduleSchema = z.object({
  reportType: z.enum(REPORT_TYPES),
  frequency: z.enum(REPORT_SCHEDULE_FREQUENCIES),
});
export type CreateReportScheduleInput = z.infer<typeof createReportScheduleSchema>;

export const updateReportScheduleSchema = z.object({ enabled: z.boolean() });
export type UpdateReportScheduleInput = z.infer<typeof updateReportScheduleSchema>;

export const reportExportQuerySchema = z.object({ format: z.enum(["json", "csv", "pdf"]) });
export type ReportExportQuery = z.infer<typeof reportExportQuerySchema>;
