"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api/client";
import { businessKeys } from "../businesses/hooks";

export interface MonitoringConfigDto {
  providers: string[];
  modes: string[];
  repetitionCount: number;
  maxPrompts: number;
  frequency: "manual" | "daily" | "weekly" | "monthly";
  enabled: boolean;
  geoCountry: string | null;
  geoCity: string | null;
  nextRunAt: string | null;
  updatedAt?: string;
}

export interface MonitoringRunDto {
  id: string;
  status: string;
  trigger: "manual" | "scheduled";
  totalTasks: number;
  succeededTasks: number;
  failedTasks: number;
  retryCount: number;
  error: { code: string; message: string } | null;
  promptCount: number;
  providers: string[];
  modes: string[];
  createdAt: string;
  completedAt: string | null;
  /** Present on the run-detail endpoint, not on the business list. */
  businessId?: string;
  startedAt?: string | null;
}

export interface RunObservationDto {
  id: string;
  promptId: string;
  promptText: string;
  promptVersion: number;
  provider: string;
  model: string;
  mode: string;
  repetition: number;
  status: string;
  answerText: string;
  citations: { url?: string; title?: string | null }[];
  error: { code: string; message: string } | null;
  searchUsed: boolean;
  groundingUsed: boolean;
  latencyMs: number;
  observedAt: string;
  entities: {
    id: string;
    observationId: string;
    entityType: "target" | "competitor";
    competitorId: string | null;
    entityName: string;
    matchLevel: string;
    mentioned: boolean;
    recommendationStatus: string;
    sentiment: string;
    listPosition: number | null;
    excerpt: string | null;
    reason: string;
    confidence: number;
    extractionMethod: string;
    correctedAt: string | null;
  }[];
  sources: { url: string; domain: string; title: string | null; sourceType: string }[];
}

const ACTIVE = new Set(["queued", "preparing", "running", "processing_results"]);
export const isActiveRun = (r?: { status: string }) => !!r && ACTIVE.has(r.status);

const base = (ws: string, id: string) =>
  `/api/v1/workspaces/${encodeURIComponent(ws)}/businesses/${encodeURIComponent(id)}/monitoring` as const;
const runPath = (ws: string, runId: string) =>
  `/api/v1/workspaces/${encodeURIComponent(ws)}/monitoring-runs/${encodeURIComponent(runId)}` as const;
const key = (ws: string, id: string) => [...businessKeys.detail(ws, id), "monitoring"] as const;

export function useMonitoring(ws: string, id: string) {
  return useQuery({
    queryKey: key(ws, id),
    queryFn: () =>
      apiFetch<{ config: MonitoringConfigDto | null; runs: MonitoringRunDto[] }>(base(ws, id)),
    refetchInterval: (q) => (q.state.data?.runs.some(isActiveRun) ? 3_000 : false),
  });
}

export function useRunDetail(ws: string, runId: string | null, active: boolean) {
  return useQuery({
    queryKey: ["monitoring-run", ws, runId],
    enabled: !!runId,
    queryFn: () =>
      apiFetch<{ run: MonitoringRunDto; observations: RunObservationDto[] }>(runPath(ws, runId!)),
    refetchInterval: active ? 3_000 : false,
  });
}

function useInvalidate(ws: string, id: string) {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: key(ws, id) });
}

export function useSaveConfig(ws: string, id: string) {
  const onSuccess = useInvalidate(ws, id);
  return useMutation({
    mutationFn: (input: Omit<MonitoringConfigDto, "nextRunAt">) =>
      apiFetch<MonitoringConfigDto>(base(ws, id), { method: "PUT", body: JSON.stringify(input) }),
    onSuccess,
  });
}

export function useStartRun(ws: string, id: string) {
  const onSuccess = useInvalidate(ws, id);
  return useMutation({
    mutationFn: (requestKey: string) =>
      apiFetch<{ runId: string; created: boolean }>(`${base(ws, id)}/runs`, {
        method: "POST",
        body: JSON.stringify({ requestKey }),
      }),
    onSuccess,
  });
}

export function useRunAction(ws: string, id: string) {
  const onSuccess = useInvalidate(ws, id);
  return useMutation({
    mutationFn: ({ runId, action }: { runId: string; action: "cancel" | "retry" }) =>
      apiFetch<unknown>(`${runPath(ws, runId)}/${action}`, { method: "POST" }),
    onSuccess,
  });
}
