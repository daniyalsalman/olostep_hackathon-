"use client";

import { inviteMemberSchema, type InviteMemberInput } from "@avp/validation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { ErrorState, Skeleton } from "@/components/feedback/states";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FormField } from "@/components/ui/form-field";
import { Input, Select } from "@/components/ui/input";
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
    <section aria-labelledby="invites-heading">
      <Card>
        <CardHeader>
          <CardTitle id="invites-heading">Invitations</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <form
            onSubmit={onSubmit}
            className="flex flex-col gap-3 sm:flex-row sm:items-end"
            noValidate
          >
            <FormField
              id="invite-email"
              label="Email"
              error={errors.email?.message}
              className="flex-1"
            >
              <Input
                id="invite-email"
                type="email"
                aria-invalid={!!errors.email}
                aria-describedby={errors.email ? "invite-email-error" : undefined}
                {...register("email")}
              />
            </FormField>
            <FormField id="invite-role" label="Role" className="sm:w-40">
              <Select id="invite-role" {...register("role")}>
                <option value="viewer">Viewer</option>
                <option value="analyst">Analyst</option>
                <option value="admin">Admin</option>
              </Select>
            </FormField>
            <Button type="submit" disabled={invite.isPending}>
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
            <Alert tone={lastInvite.emailDelivered ? "success" : "info"}>
              <div className="flex flex-col gap-2">
                <span>
                  {lastInvite.emailDelivered
                    ? `Invitation emailed to ${lastInvite.email}.`
                    : `Email delivery is not configured. Share this link with ${lastInvite.email}:`}
                </span>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <Input
                    readOnly
                    value={lastInvite.acceptUrl}
                    aria-label="Invitation link"
                    className="font-mono text-caption"
                  />
                  <Button
                    size="sm"
                    variant="secondary"
                    type="button"
                    className="shrink-0"
                    onClick={() => void navigator.clipboard.writeText(lastInvite.acceptUrl)}
                  >
                    Copy
                  </Button>
                </div>
              </div>
            </Alert>
          )}

          {list.isPending ? (
            <Skeleton className="h-12" />
          ) : list.isError ? (
            <ErrorState message={list.error.message} onRetry={() => void list.refetch()} />
          ) : list.data.length === 0 ? (
            <p className="text-caption text-ink-muted">No pending invitations.</p>
          ) : (
            <ul className="divide-y divide-line overflow-hidden rounded-md border border-line">
              {list.data.map((i) => (
                <li
                  key={i.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <span className="truncate text-ui font-medium text-ink">{i.email}</span>
                    <span className="text-caption text-ink-muted">
                      <span className="capitalize">{i.role}</span>
                      {" · expires "}
                      {new Date(i.expiresAt).toLocaleDateString()}
                    </span>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={revoke.isPending}
                    onClick={() => revoke.mutate(i.id)}
                  >
                    Revoke
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
