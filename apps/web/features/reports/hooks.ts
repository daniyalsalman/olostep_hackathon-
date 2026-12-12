"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ReportSnapshot, ReportType } from "@avp/shared";
import { apiFetch } from "@/lib/api/client";
import { businessKeys } from "../businesses/hooks";

export interface ReportSummaryDto {
  id: string;
  businessId: string;
  reportType: ReportType;
  status: "generating" | "ready" | "failed";
  title: string;
  periodStart: string;
  periodEnd: string;
  error: { code: string; message: string } | null;
  generatedAt: string | null;
  createdAt: string;
}
export interface ReportDetailDto extends ReportSummaryDto {
  snapshot: ReportSnapshot | null;
  reportVersion: string | null;
}

const ws = (workspaceId: string) =>
  `/api/v1/workspaces/${encodeURIComponent(workspaceId)}` as const;
export const reportExportUrl = (
  workspaceId: string,
  reportId: string,
  format: "csv" | "json" | "pdf",
) => `${ws(workspaceId)}/reports/${encodeURIComponent(reportId)}/export?format=${format}`;

const listKey = (workspaceId: string, businessId: string) => [
  ...businessKeys.detail(workspaceId, businessId),
  "reports",
];

export function useReports(workspaceId: string, businessId: string) {
  return useQuery({
    queryKey: listKey(workspaceId, businessId),
    queryFn: () =>
      apiFetch<ReportSummaryDto[]>(
        `${ws(workspaceId)}/businesses/${encodeURIComponent(businessId)}/reports`,
      ),
    refetchInterval: (q) => (q.state.data?.some((r) => r.status === "generating") ? 3_000 : false),
  });
}

export function useCreateReport(workspaceId: string, businessId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { reportType: ReportType; days?: number }) =>
      apiFetch<{ reportId: string; jobId: string }>(
        `${ws(workspaceId)}/businesses/${encodeURIComponent(businessId)}/reports`,
        { method: "POST", body: JSON.stringify(input) },
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: listKey(workspaceId, businessId) }),
  });
}

export function useReport(workspaceId: string, reportId: string) {
  return useQuery({
    queryKey: ["workspaces", workspaceId, "reports", reportId],
    queryFn: () =>
      apiFetch<ReportDetailDto>(`${ws(workspaceId)}/reports/${encodeURIComponent(reportId)}`),
    refetchInterval: (q) => (q.state.data?.status === "generating" ? 3_000 : false),
  });
}
