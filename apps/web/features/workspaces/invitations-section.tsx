"use client";

import { inviteMemberSchema, type InviteMemberInput } from "@avp/validation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { ErrorState, Skeleton } from "@/components/feedback/states";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { apiFetch, ApiClientError } from "@/lib/api/client";

interface InvitationDto {
  id: string;
  email: string;
  role: string;
  expiresAt: string;
}
interface CreatedInvitationDto extends InvitationDto {
  acceptUrl: string;
  emailDelivered: boolean;
}

export function InvitationsSection({ workspaceId }: { workspaceId: string }) {
  const qc = useQueryClient();
  const base = `/api/v1/workspaces/${encodeURIComponent(workspaceId)}/invitations` as const;
  const key = ["workspaces", workspaceId, "invitations"];
  const list = useQuery({ queryKey: key, queryFn: () => apiFetch<InvitationDto[]>(base) });
  const [lastInvite, setLastInvite] = useState<CreatedInvitationDto | null>(null);

  const invite = useMutation({
    mutationFn: (input: InviteMemberInput) =>
      apiFetch<CreatedInvitationDto>(base, { method: "POST", body: JSON.stringify(input) }),
    onSuccess: (created) => {
      setLastInvite(created);
      void qc.invalidateQueries({ queryKey: key });
    },
  });
  const revoke = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`${base}/${encodeURIComponent(id)}` as `/api/v1/${string}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: key }),
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<InviteMemberInput>({
    resolver: zodResolver(inviteMemberSchema),
    defaultValues: { role: "viewer" },
  });
  const onSubmit = handleSubmit(async (values) => {
    await invite
      .mutateAsync(values)
      .then(() => reset({ email: "", role: values.role }))
      .catch(() => undefined);
  });

  return (
    <section aria-labelledby="invites-heading" className="flex flex-col gap-3">
      <h2 id="invites-heading" className="text-sm font-medium">
        Invitations
      </h2>
      <form
        onSubmit={onSubmit}
        className="flex flex-col gap-3 rounded-lg border border-border p-4 sm:flex-row sm:items-end"
        noValidate
      >
        <div className="flex-1">
          <FormField id="invite-email" label="Email" error={errors.email?.message}>
            <Input
              id="invite-email"
              type="email"
              aria-invalid={!!errors.email}
              {...register("email")}
            />
          </FormField>
        </div>
        <FormField id="invite-role" label="Role">
          <select
            id="invite-role"
            className="h-9 rounded-md border border-border bg-background px-2 text-sm"
            {...register("role")}
          >
            <option value="viewer">Viewer</option>
            <option value="analyst">Analyst</option>
            <option value="admin">Admin</option>
          </select>
        </FormField>
        <Button type="submit" size="sm" disabled={invite.isPending}>
          {invite.isPending ? "Inviting…" : "Send invite"}
        </Button>
      </form>
      {invite.isError && (
        <Alert>
          {invite.error instanceof ApiClientError
            ? invite.error.message
            : "Could not send the invitation."}
        </Alert>
      )}
      {lastInvite && (
        <Alert
          tone={lastInvite.emailDelivered ? "success" : "info"}
          className="flex flex-col gap-2"
        >
          <span>
            {lastInvite.emailDelivered
              ? `Invitation emailed to ${lastInvite.email}.`
              : `Email delivery is not configured. Share this link with ${lastInvite.email}:`}
          </span>
          <div className="flex gap-2">
            <Input
              readOnly
              value={lastInvite.acceptUrl}
              aria-label="Invitation link"
              className="font-mono text-xs"
            />
            <Button
              size="sm"
              variant="outline"
              type="button"
              onClick={() => void navigator.clipboard.writeText(lastInvite.acceptUrl)}
            >
              Copy
            </Button>
          </div>
        </Alert>
      )}
      {list.isPending ? (
        <Skeleton className="h-12" />
      ) : list.isError ? (
        <ErrorState message={list.error.message} onRetry={() => void list.refetch()} />
      ) : list.data.length === 0 ? (
        <p className="text-xs text-muted-foreground">No pending invitations.</p>
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border text-sm">
          {list.data.map((i) => (
            <li key={i.id} className="flex items-center justify-between px-4 py-2">
              <span>
                {i.email} <span className="text-muted-foreground">· {i.role}</span>
              </span>
              <span className="flex items-center gap-3">
                <span className="text-xs text-muted-foreground">
                  expires {new Date(i.expiresAt).toLocaleDateString()}
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={revoke.isPending}
                  onClick={() => revoke.mutate(i.id)}
                >
                  Revoke
                </Button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
