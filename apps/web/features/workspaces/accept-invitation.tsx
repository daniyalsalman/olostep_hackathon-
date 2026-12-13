"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { apiFetch, ApiClientError } from "@/lib/api/client";

export function AcceptInvitation({ token }: { token: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const accept = async () => {
    setPending(true);
    setError(null);
    try {
      const { workspaceId } = await apiFetch<{ workspaceId: string }>(
        "/api/v1/invitations/accept",
        {
          method: "POST",
          body: JSON.stringify({ token }),
        },
      );
      router.replace(`/workspaces/${workspaceId}/settings` as never);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not accept the invitation.");
      setPending(false);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {error && <Alert>{error}</Alert>}
      <Button className="w-full" onClick={() => void accept()} disabled={pending}>
        {pending ? "Joining…" : "Accept invitation"}
      </Button>
    </div>
  );
}
