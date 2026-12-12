"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api/client";
import { businessKeys } from "../businesses/hooks";
import { isActiveJob, type ResearchJobDto } from "../research/hooks";

export type CompetitorStatus = "suggested" | "approved" | "rejected";

export interface CompetitorDto {
  id: string;
  name: string;
  website: string | null;
  domain: string | null;
  aliases: string[];
  description: string | null;
  relationshipType: string;
  status: CompetitorStatus;
  source: "user" | "inferred";
  confidence: number | null;
  evidence: {
    id: string;
    observationType: string;
    observationData: { query?: string; url?: string; title?: string | null };
    observedAt: string;
  }[];
}

export interface DiscoveryJobDto extends Omit<ResearchJobDto, "outputMetadata"> {
  outputMetadata: { queries?: number; candidates?: number; suggestionsAdded?: number } | null;
}

const base = (ws: string, id: string) =>
  `/api/v1/workspaces/${encodeURIComponent(ws)}/businesses/${encodeURIComponent(id)}` as const;
const itemPath = (ws: string, competitorId: string) =>
  `/api/v1/workspaces/${encodeURIComponent(ws)}/competitors/${encodeURIComponent(competitorId)}` as const;
const key = (ws: string, id: string) => [...businessKeys.detail(ws, id), "competitors"] as const;

export function useCompetitors(ws: string, id: string) {
  return useQuery({
    queryKey: key(ws, id),
    queryFn: () =>
      apiFetch<{ competitors: CompetitorDto[]; jobs: DiscoveryJobDto[] }>(
        `${base(ws, id)}/competitors`,
      ),
    refetchInterval: (q) => (isActiveJob(q.state.data?.jobs[0]) ? 3_000 : false),
  });
}

function useInvalidate(ws: string, id: string) {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: key(ws, id) });
}

export function useAddCompetitor(ws: string, id: string) {
  const onSuccess = useInvalidate(ws, id);
  return useMutation({
    mutationFn: (input: { name: string; website?: string | null }) =>
      apiFetch<CompetitorDto>(`${base(ws, id)}/competitors`, {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess,
  });
}

export function useUpdateCompetitor(ws: string, id: string) {
  const onSuccess = useInvalidate(ws, id);
  return useMutation({
    mutationFn: ({ competitorId, ...patch }: { competitorId: string; status?: CompetitorStatus }) =>
      apiFetch<CompetitorDto>(itemPath(ws, competitorId), {
        method: "PATCH",
        body: JSON.stringify(patch),
      }),
    onSuccess,
  });
}

export function useDeleteCompetitor(ws: string, id: string) {
  const onSuccess = useInvalidate(ws, id);
  return useMutation({
    mutationFn: (competitorId: string) =>
      apiFetch<{ deleted: true }>(itemPath(ws, competitorId), { method: "DELETE" }),
    onSuccess,
  });
}

export function useStartDiscovery(ws: string, id: string) {
  const onSuccess = useInvalidate(ws, id);
  return useMutation({
    mutationFn: () =>
      apiFetch<{ jobId: string; created: boolean }>(`${base(ws, id)}/competitor-discovery`, {
        method: "POST",
      }),
    onSuccess,
  });
}
