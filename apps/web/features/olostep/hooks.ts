"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api/client";

export type OlostepJobKind = "crawl" | "batch" | "answer" | "monitor";

export interface OlostepJobDto {
  id: string;
  jobType: string;
  status: string;
  progress: number;
  externalJobId: string | null;
  inputMetadata?: Record<string, unknown> | null;
  outputMetadata: Record<string, unknown> | null;
  error: { code: string; message: string } | null;
  createdAt: string;
  startedAt?: string | null;
  completedAt: string | null;
}

const base = (workspaceId: string) =>
  `/api/v1/workspaces/${encodeURIComponent(workspaceId)}/olostep` as const;
const jobsKey = (workspaceId: string) => ["workspaces", workspaceId, "olostep", "jobs"] as const;

const ACTIVE = new Set(["queued", "delayed", "running"]);

export function useOlostepJobs(workspaceId: string) {
  return useQuery({
    queryKey: jobsKey(workspaceId),
    queryFn: () => apiFetch<OlostepJobDto[]>(`${base(workspaceId)}/jobs`),
    refetchInterval: (query) =>
      query.state.data?.some((job) => ACTIVE.has(job.status)) ? 3_000 : false,
  });
}

export function useOlostepJob(workspaceId: string, jobId: string | null) {
  return useQuery({
    queryKey: [...jobsKey(workspaceId), jobId] as const,
    enabled: !!jobId,
    queryFn: () =>
      apiFetch<OlostepJobDto>(`${base(workspaceId)}/jobs/${encodeURIComponent(jobId!)}`),
  });
}

export type OlostepJobInput =
  | { kind: "crawl"; body: { startUrl: string; maxPages: number; maxDepth?: number } }
  | { kind: "batch"; body: { items: { customId: string; url: string }[]; idempotencyKey: string } }
  | { kind: "answer"; body: { task: string } }
  | { kind: "monitor"; body: { query: string; frequency?: string } };

export function useStartOlostepJob(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ kind, body }: OlostepJobInput) =>
      apiFetch<{ jobId: string; created: boolean }>(`${base(workspaceId)}/${kind}`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: jobsKey(workspaceId) }),
  });
}
