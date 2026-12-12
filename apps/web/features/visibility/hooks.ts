"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { VisibilityMetrics } from "@avp/shared";
import { apiFetch } from "@/lib/api/client";
import { businessKeys } from "../businesses/hooks";

export interface Rate {
  value: number | null;
  count: number;
  sample: number;
}

export interface VisibilityDto {
  segment: { days: number; mode: string | null; cohort: string | null; provider: string | null };
  available: { modes: string[]; cohorts: string[]; providers: string[] };
  lastObservedAt: string | null;
  overview: VisibilityMetrics;
  byProvider: { provider: string; metrics: VisibilityMetrics; lastObservedAt: string | null }[];
  byCohort: { cohort: string; metrics: VisibilityMetrics }[];
  trend: {
    key: string;
    observedAt: string;
    mentionRate: Rate;
    recommendationRate: Rate;
    shareOfVoice: Rate;
    sample: number;
  }[];
  competitors: {
    key: string;
    name: string;
    mentionRate: Rate;
    recommendationRate: Rate;
    shareOfVoice: Rate;
    overlap: Rate;
  }[];
  prompts: {
    promptId: string;
    promptText: string;
    category: string;
    cohort: string;
    mentionRate: Rate;
    recommendationRate: Rate;
    competitorsMentioned: { name: string; count: number }[];
  }[];
  citations: { domain: string; sourceType: string; responses: number }[];
}

export interface VisibilityFilters {
  days: number;
  mode?: string;
  cohort?: string;
  provider?: string;
}

export function useVisibility(ws: string, id: string, f: VisibilityFilters) {
  const params = new URLSearchParams({ days: String(f.days) });
  if (f.mode) params.set("mode", f.mode);
  if (f.cohort) params.set("cohort", f.cohort);
  if (f.provider) params.set("provider", f.provider);
  return useQuery({
    queryKey: [...businessKeys.detail(ws, id), "visibility", params.toString()],
    queryFn: () =>
      apiFetch<VisibilityDto>(
        `/api/v1/workspaces/${encodeURIComponent(ws)}/businesses/${encodeURIComponent(id)}/visibility?${params}`,
      ),
    placeholderData: keepPreviousData,
  });
}
