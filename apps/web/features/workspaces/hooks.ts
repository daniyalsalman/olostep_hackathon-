"use client";

import type { CreateWorkspaceInput, UpdateWorkspaceInput } from "@avp/validation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api/client";
import type { MemberDto, ProfileDto, WorkspaceDetailDto, WorkspaceSummaryDto } from "./types";

export const workspaceKeys = {
  all: ["workspaces"] as const,
  detail: (id: string) => ["workspaces", id] as const,
  members: (id: string) => ["workspaces", id, "members"] as const,
  me: ["me"] as const,
};

export function useMe() {
  return useQuery({
    queryKey: workspaceKeys.me,
    queryFn: () => apiFetch<ProfileDto>("/api/v1/me"),
  });
}

export function useWorkspaces() {
  return useQuery({
    queryKey: workspaceKeys.all,
    queryFn: () => apiFetch<WorkspaceSummaryDto[]>("/api/v1/workspaces"),
  });
}

export function useWorkspace(id: string) {
  return useQuery({
    queryKey: workspaceKeys.detail(id),
    queryFn: () => apiFetch<WorkspaceDetailDto>(`/api/v1/workspaces/${encodeURIComponent(id)}`),
  });
}

export function useMembers(id: string) {
  return useQuery({
    queryKey: workspaceKeys.members(id),
    queryFn: () => apiFetch<MemberDto[]>(`/api/v1/workspaces/${encodeURIComponent(id)}/members`),
  });
}

export function useCreateWorkspace() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateWorkspaceInput) =>
      apiFetch<WorkspaceSummaryDto>("/api/v1/workspaces", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: workspaceKeys.all }),
  });
}

export function useUpdateWorkspace(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: UpdateWorkspaceInput) =>
      apiFetch<{ id: string; name: string; slug: string }>(
        `/api/v1/workspaces/${encodeURIComponent(id)}`,
        { method: "PATCH", body: JSON.stringify(patch) },
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: workspaceKeys.all }),
  });
}

export function useRemoveMember(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (memberId: string) =>
      apiFetch<{ id: string; removed: true }>(
        `/api/v1/workspaces/${encodeURIComponent(workspaceId)}/members/${encodeURIComponent(memberId)}`,
        { method: "DELETE" },
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: workspaceKeys.all }),
  });
}
