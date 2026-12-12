"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api/client";
import { businessKeys } from "../businesses/hooks";
import { isActiveJob, type ResearchJobDto } from "../research/hooks";

export type PromptStatus = "draft" | "approved" | "paused" | "rejected" | "archived";

export interface PromptDto {
  id: string;
  text: string;
  category: string;
  intent: string | null;
  cohort: "branded" | "non_branded";
  language: string;
  country: string | null;
  location: string | null;
  serviceName: string | null;
  priority: number;
  priorityFactors: Record<string, number> | null;
  status: PromptStatus;
  generationMethod: "manual" | "template" | "llm";
  promptVersion: number;
}

export interface GenerationJobDto extends Omit<ResearchJobDto, "outputMetadata"> {
  outputMetadata: { generated?: number; added?: number; duplicates?: number } | null;
}

const base = (ws: string, id: string) =>
  `/api/v1/workspaces/${encodeURIComponent(ws)}/businesses/${encodeURIComponent(id)}/prompts` as const;
const item = (ws: string, promptId: string) =>
  `/api/v1/workspaces/${encodeURIComponent(ws)}/prompts/${encodeURIComponent(promptId)}` as const;
const key = (ws: string, id: string) => [...businessKeys.detail(ws, id), "prompts"] as const;

export function usePrompts(ws: string, id: string) {
  return useQuery({
    queryKey: key(ws, id),
    queryFn: () => apiFetch<{ prompts: PromptDto[]; jobs: GenerationJobDto[] }>(base(ws, id)),
    refetchInterval: (q) => (isActiveJob(q.state.data?.jobs[0]) ? 3_000 : false),
  });
}

function useInvalidate(ws: string, id: string) {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: key(ws, id) });
}

export function useAddPrompt(ws: string, id: string) {
  const onSuccess = useInvalidate(ws, id);
  return useMutation({
    mutationFn: (input: {
      text: string;
      category: string;
      cohort: string;
      location?: string | null;
    }) => apiFetch<PromptDto>(base(ws, id), { method: "POST", body: JSON.stringify(input) }),
    onSuccess,
  });
}

export function useEditPrompt(ws: string, id: string) {
  const onSuccess = useInvalidate(ws, id);
  return useMutation({
    mutationFn: ({
      promptId,
      ...patch
    }: { promptId: string } & Partial<Pick<PromptDto, "text" | "priority" | "status">>) =>
      apiFetch<PromptDto>(item(ws, promptId), { method: "PATCH", body: JSON.stringify(patch) }),
    onSuccess,
  });
}

export function useDeletePrompt(ws: string, id: string) {
  const onSuccess = useInvalidate(ws, id);
  return useMutation({
    mutationFn: (promptId: string) =>
      apiFetch<{ deleted: true }>(item(ws, promptId), { method: "DELETE" }),
    onSuccess,
  });
}

export function useSetPromptStatus(ws: string, id: string) {
  const onSuccess = useInvalidate(ws, id);
  return useMutation({
    mutationFn: (input: { promptIds: string[]; status: Exclude<PromptStatus, "draft"> }) =>
      apiFetch<{ updated: number }>(`${base(ws, id)}/status`, {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess,
  });
}

export function useGeneratePrompts(ws: string, id: string) {
  const onSuccess = useInvalidate(ws, id);
  return useMutation({
    mutationFn: () =>
      apiFetch<{ jobId: string; created: boolean }>(`${base(ws, id)}/generate`, { method: "POST" }),
    onSuccess,
  });
}
