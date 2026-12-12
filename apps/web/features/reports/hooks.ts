"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ReportScheduleFrequency, ReportSnapshot, ReportType } from "@avp/shared";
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

export interface ReportScheduleDto {
  id: string;
  businessId: string;
  reportType: ReportType;
  frequency: ReportScheduleFrequency;
  enabled: boolean;
  nextRunAt: string | null;
  lastRunAt: string | null;
  createdAt: string;
}

const schedulesKey = (workspaceId: string, businessId: string) => [
  ...listKey(workspaceId, businessId),
  "schedules",
];

export function useReportSchedules(workspaceId: string, businessId: string) {
  return useQuery({
    queryKey: schedulesKey(workspaceId, businessId),
    queryFn: () =>
      apiFetch<ReportScheduleDto[]>(
        `${ws(workspaceId)}/businesses/${encodeURIComponent(businessId)}/reports/schedules`,
      ),
  });
}

export function useSaveReportSchedule(workspaceId: string, businessId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { reportType: ReportType; frequency: ReportScheduleFrequency }) =>
      apiFetch<ReportScheduleDto>(
        `${ws(workspaceId)}/businesses/${encodeURIComponent(businessId)}/reports/schedules`,
        { method: "POST", body: JSON.stringify(input) },
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: schedulesKey(workspaceId, businessId) }),
  });
}

export function useUpdateReportSchedule(workspaceId: string, businessId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { scheduleId: string; enabled: boolean }) =>
      apiFetch<ReportScheduleDto>(
        `${ws(workspaceId)}/businesses/${encodeURIComponent(businessId)}/reports/schedules/${encodeURIComponent(input.scheduleId)}`,
        { method: "PATCH", body: JSON.stringify({ enabled: input.enabled }) },
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: schedulesKey(workspaceId, businessId) }),
  });
}

export function useDeleteReportSchedule(workspaceId: string, businessId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (scheduleId: string) =>
      apiFetch<{ deleted: boolean }>(
        `${ws(workspaceId)}/businesses/${encodeURIComponent(businessId)}/reports/schedules/${encodeURIComponent(scheduleId)}`,
        { method: "DELETE" },
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: schedulesKey(workspaceId, businessId) }),
  });
}
