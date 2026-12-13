"use client";

import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api/client";
import { businessKeys } from "../businesses/hooks";

/** One recorded provider response. Citations and usage stay loosely typed on the wire. */
export interface ObservationDto {
  id: string;
  promptId: string;
  promptVersion: number;
  provider: string;
  model: string;
  mode: "model_only" | "web_grounded";
  status: "success" | "partial" | "failed";
  responseId: string | null;
  answerText: string;
  citations: Record<string, unknown>[];
  usage: Record<string, unknown>;
  error: { code: string; message: string } | null;
  searchUsed: boolean;
  groundingUsed: boolean;
  latencyMs: number;
  observedAt: string;
}

export interface ObservationJobDto {
  id: string;
  status: string;
  progress: number;
  attempts: number;
  error: { code: string; message: string } | null;
  outputMetadata: Record<string, unknown> | null;
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
}

const ACTIVE = new Set(["queued", "delayed", "running"]);

const base = (ws: string, id: string) =>
  `/api/v1/workspaces/${encodeURIComponent(ws)}/businesses/${encodeURIComponent(id)}/observations` as const;

/**
 * Raw answers for one business. The endpoint caps the list at the newest 100;
 * aggregated totals live on the visibility dashboard, not here.
 */
export function useObservations(workspaceId: string, businessId: string) {
  return useQuery({
    queryKey: [...businessKeys.detail(workspaceId, businessId), "observations"] as const,
    queryFn: () =>
      apiFetch<{ observations: ObservationDto[]; jobs: ObservationJobDto[] }>(
        base(workspaceId, businessId),
      ),
    refetchInterval: (query) =>
      query.state.data?.jobs.some((job) => ACTIVE.has(job.status)) ? 3_000 : false,
  });
}
