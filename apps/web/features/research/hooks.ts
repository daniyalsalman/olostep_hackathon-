"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api/client";
import { businessKeys } from "../businesses/hooks";

export interface ResearchJobDto {
  id: string;
  status: string;
  progress: number;
  attempts: number;
  error: { code: string; message: string } | null;
  outputMetadata: {
    urlsDiscovered?: number;
    pagesScraped?: number;
    pagesFailed?: number;
    identifiersAdded?: number;
  } | null;
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
}

export interface BusinessResearchDto {
  jobs: ResearchJobDto[];
  urls: { id: string; url: string; discoveredVia: string; lastSeenAt: string }[];
  pages: {
    id: string;
    url: string;
    title: string | null;
    httpStatus: number | null;
    fetchedAt: string;
  }[];
}

const path = (ws: string, id: string) =>
  `/api/v1/workspaces/${encodeURIComponent(ws)}/businesses/${encodeURIComponent(id)}/research` as const;
const key = (ws: string, id: string) => [...businessKeys.detail(ws, id), "research"] as const;
const ACTIVE = new Set(["queued", "delayed", "running"]);

export const isActiveJob = (job: { status: string } | undefined) => !!job && ACTIVE.has(job.status);

export function useBusinessResearch(ws: string, id: string) {
  const qc = useQueryClient();
  return useQuery({
    queryKey: key(ws, id),
    queryFn: async () => {
      const data = await apiFetch<BusinessResearchDto>(path(ws, id));
      // Research adds inferred identifiers; refresh the profile once a run has finished.
      if (data.jobs[0]?.status === "completed") {
        void qc.invalidateQueries({ queryKey: businessKeys.detail(ws, id), exact: true });
      }
      return data;
    },
    refetchInterval: (q) => (isActiveJob(q.state.data?.jobs[0]) ? 3_000 : false),
  });
}

export function useStartResearch(ws: string, id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiFetch<{ jobId: string; created: boolean }>(path(ws, id), { method: "POST" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: key(ws, id) }),
  });
}
