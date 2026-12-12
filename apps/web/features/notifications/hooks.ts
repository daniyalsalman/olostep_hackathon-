"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { NotificationType } from "@avp/shared";
import { apiFetch } from "@/lib/api/client";

export interface NotificationDto {
  id: string;
  businessId: string | null;
  notificationType: NotificationType;
  title: string;
  message: string;
  readAt: string | null;
  createdAt: string;
}
export interface PreferenceDto {
  type: NotificationType;
  inApp: boolean;
  email: boolean;
}
export interface AlertSettingsDto {
  enabled: boolean;
  minSample: number;
  changePoints: number;
}

const ws = (id: string) => `/api/v1/workspaces/${encodeURIComponent(id)}` as const;
const keys = {
  list: (w: string) => ["workspaces", w, "notifications"] as const,
  prefs: (w: string) => ["workspaces", w, "notification-preferences"] as const,
  alerts: (w: string, b: string) => ["workspaces", w, "businesses", b, "alert-settings"] as const,
};

export function useNotifications(workspaceId: string) {
  return useQuery({
    queryKey: keys.list(workspaceId),
    queryFn: () =>
      apiFetch<{ items: NotificationDto[]; unread: number }>(`${ws(workspaceId)}/notifications`),
    refetchInterval: 60_000,
  });
}

export function useMarkRead(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (ids?: string[]) =>
      apiFetch<{ updated: number }>(`${ws(workspaceId)}/notifications/read`, {
        method: "POST",
        body: JSON.stringify(ids ? { ids } : {}),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.list(workspaceId) }),
  });
}

export function usePreferences(workspaceId: string) {
  return useQuery({
    queryKey: keys.prefs(workspaceId),
    queryFn: () => apiFetch<PreferenceDto[]>(`${ws(workspaceId)}/notification-preferences`),
  });
}

export function useSavePreferences(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (preferences: PreferenceDto[]) =>
      apiFetch<PreferenceDto[]>(`${ws(workspaceId)}/notification-preferences`, {
        method: "PUT",
        body: JSON.stringify({ preferences }),
      }),
    onSuccess: (data) => qc.setQueryData(keys.prefs(workspaceId), data),
  });
}

export function useAlertSettings(workspaceId: string, businessId: string) {
  return useQuery({
    queryKey: keys.alerts(workspaceId, businessId),
    queryFn: () =>
      apiFetch<AlertSettingsDto>(
        `${ws(workspaceId)}/businesses/${encodeURIComponent(businessId)}/alert-settings`,
      ),
  });
}

export function useSaveAlertSettings(workspaceId: string, businessId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: AlertSettingsDto) =>
      apiFetch<AlertSettingsDto>(
        `${ws(workspaceId)}/businesses/${encodeURIComponent(businessId)}/alert-settings`,
        { method: "PUT", body: JSON.stringify(input) },
      ),
    onSuccess: (data) => qc.setQueryData(keys.alerts(workspaceId, businessId), data),
  });
}
