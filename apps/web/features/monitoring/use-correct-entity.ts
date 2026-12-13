"use client";

import type { EntityCorrectionInput } from "@avp/validation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api/client";

/**
 * Human correction of one entity classification. Invalidates the run detail so
 * the corrected row and its evidence re-render from the server.
 */
export function useCorrectEntity(workspaceId: string, runId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      entityId,
      correction,
    }: {
      entityId: string;
      correction: EntityCorrectionInput;
    }) =>
      apiFetch<{ corrected: true }>(
        `/api/v1/workspaces/${encodeURIComponent(workspaceId)}/observation-entities/${encodeURIComponent(entityId)}`,
        { method: "PATCH", body: JSON.stringify(correction) },
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["monitoring-run", workspaceId, runId] });
    },
  });
}
