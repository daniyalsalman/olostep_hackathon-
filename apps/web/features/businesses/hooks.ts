"use client";

import type { CreateBusinessInput, UpdateBusinessInput } from "@avp/validation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api/client";
import type { BusinessProfileDto, BusinessSummaryDto, ProfileVersionDto } from "./types";

const base = (ws: string) => `/api/v1/workspaces/${encodeURIComponent(ws)}/businesses` as const;
const one = (ws: string, id: string) =>
  `${base(ws)}/${encodeURIComponent(id)}` as `/api/v1/${string}`;

export const businessKeys = {
  list: (ws: string) => ["workspaces", ws, "businesses"] as const,
  detail: (ws: string, id: string) => ["workspaces", ws, "businesses", id] as const,
  versions: (ws: string, id: string) => ["workspaces", ws, "businesses", id, "versions"] as const,
};

export function useBusinesses(ws: string) {
  return useQuery({
    queryKey: businessKeys.list(ws),
    queryFn: () => apiFetch<BusinessSummaryDto[]>(base(ws)),
  });
}

export function useBusiness(ws: string, id: string) {
  return useQuery({
    queryKey: businessKeys.detail(ws, id),
    queryFn: () => apiFetch<BusinessProfileDto>(one(ws, id)),
  });
}

export function useBusinessVersions(ws: string, id: string) {
  return useQuery({
    queryKey: businessKeys.versions(ws, id),
    queryFn: () => apiFetch<ProfileVersionDto[]>(`${one(ws, id)}/versions` as `/api/v1/${string}`),
  });
}

export function useSaveBusiness(ws: string, id?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateBusinessInput | UpdateBusinessInput) =>
      apiFetch<BusinessProfileDto>(id ? one(ws, id) : base(ws), {
        method: id ? "PATCH" : "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: businessKeys.list(ws) }),
  });
}

export function useDeleteBusiness(ws: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiFetch(one(ws, id), { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: businessKeys.list(ws) }),
  });
}
