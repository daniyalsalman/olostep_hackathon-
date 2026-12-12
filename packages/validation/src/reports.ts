import { REPORT_TYPES } from "@avp/shared";
import { z } from "zod";

export const createReportSchema = z.object({
  reportType: z.enum(REPORT_TYPES),
  /** Monitoring period ending now. Defaults to the report type's standard period. */
  days: z.number().int().min(1).max(365).optional(),
});
export type CreateReportInput = z.infer<typeof createReportSchema>;

export const reportExportQuerySchema = z.object({ format: z.enum(["json", "csv", "pdf"]) });
export type ReportExportQuery = z.infer<typeof reportExportQuerySchema>;
