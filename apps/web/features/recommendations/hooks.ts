"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef } from "react";
import { apiFetch } from "@/lib/api/client";
import { businessKeys } from "../businesses/hooks";
import { isActiveJob, type ResearchJobDto } from "../research/hooks";

export type RecommendationStatus =
  "suggested" | "approved" | "in_progress" | "completed" | "dismissed";
export type RecommendationCategory =
  "content" | "citations" | "entity_consistency" | "reputation" | "technical" | "competitive_gap";

export interface RecommendationEvidenceDto {
  id: string;
  recommendationId: string;
  observationId: string;
  explanation: string;
  answerText: string;
  provider: string;
  model: string;
  mode: string;
  observedAt: string;
  promptText: string;
}

export interface RecommendationDto {
  id: string;
  title: string;
  description: string;
  observedFact: string;
  inference: string;
  suggestedActions: string[];
  uncertainty: string;
  category: RecommendationCategory;
  priority: "low" | "medium" | "high" | "critical";
  effort: "low" | "medium" | "high";
  confidence: number;
  status: RecommendationStatus;
  createdAt: string;
  evidence: RecommendationEvidenceDto[];
}

export interface StrategistJobDto extends Omit<ResearchJobDto, "outputMetadata"> {
  outputMetadata: {
    observationsConsidered?: number;
    promptsConsidered?: number;
    candidates?: number;
    recommendationsCreated?: number;
    evidenceAdded?: number;
  } | null;
}

export interface BusinessRecommendationsDto {
  recommendations: RecommendationDto[];
  jobs: StrategistJobDto[];
}

const base = (workspaceId: string, businessId: string) =>
  `/api/v1/workspaces/${encodeURIComponent(workspaceId)}/businesses/${encodeURIComponent(businessId)}/recommendations` as const;
const item = (workspaceId: string, recommendationId: string) =>
  `/api/v1/workspaces/${encodeURIComponent(workspaceId)}/recommendations/${encodeURIComponent(recommendationId)}` as const;
const key = (workspaceId: string, businessId: string) =>
  [...businessKeys.detail(workspaceId, businessId), "recommendations"] as const;

export function useBusinessRecommendations(workspaceId: string, businessId: string) {
  return useQuery({
    queryKey: key(workspaceId, businessId),
    queryFn: () => apiFetch<BusinessRecommendationsDto>(base(workspaceId, businessId)),
    refetchInterval: (query) => (isActiveJob(query.state.data?.jobs[0]) ? 3_000 : false),
  });
}

function useInvalidate(workspaceId: string, businessId: string) {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: key(workspaceId, businessId) });
}

export function useGenerateRecommendations(workspaceId: string, businessId: string) {
  const onSuccess = useInvalidate(workspaceId, businessId);
  const requestKey = useRef<string | null>(null);
  return useMutation({
    mutationFn: () => {
      requestKey.current ??= crypto.randomUUID();
      return apiFetch<{ jobId: string; created: boolean }>(base(workspaceId, businessId), {
        method: "POST",
        body: JSON.stringify({ idempotencyKey: requestKey.current }),
      });
    },
    onSuccess: () => {
      requestKey.current = null;
      return onSuccess();
    },
  });
}

export function useSetRecommendationStatus(workspaceId: string, businessId: string) {
  const onSuccess = useInvalidate(workspaceId, businessId);
  return useMutation({
    mutationFn: ({
      recommendationId,
      status,
    }: {
      recommendationId: string;
      status: Exclude<RecommendationStatus, "suggested">;
    }) =>
      apiFetch<{ updated: true }>(item(workspaceId, recommendationId), {
        method: "PATCH",
        body: JSON.stringify({ status }),
      }),
    onSuccess,
  });
}
