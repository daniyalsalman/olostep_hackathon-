"use client";

import { can, canManageMember } from "@avp/auth";
import { updateWorkspaceSchema, type UpdateWorkspaceInput } from "@avp/validation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { EmptyState, ErrorState, Skeleton } from "@/components/feedback/states";
import { Alert } from "@/components/ui/alert";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { Table, TableShell, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { ApiClientError } from "@/lib/api/client";
import { InvitationsSection } from "./invitations-section";
import { useMe, useMembers, useRemoveMember, useUpdateWorkspace, useWorkspace } from "./hooks";
import type { MemberDto, WorkspaceDetailDto } from "./types";

const ROLE_TONE: Record<MemberDto["role"], BadgeTone> = {
  owner: "brand",
  admin: "neutral",
  analyst: "neutral",
  viewer: "outline",
};

export function WorkspaceSettings({ workspaceId }: { workspaceId: string }) {
  const workspace = useWorkspace(workspaceId);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        back={{ href: "/workspaces", label: "All workspaces" }}
        title={workspace.data?.name ?? "Workspace settings"}
        description={workspace.data ? "Workspace settings" : undefined}
      />
      {workspace.isPending ? (
        <div className="flex flex-col gap-6" aria-busy>
          <Skeleton className="h-52" />
          <Skeleton className="h-64" />
        </div>
      ) : workspace.isError ? (
        workspace.error instanceof ApiClientError &&
        workspace.error.code === "RESOURCE_NOT_FOUND" ? (
          <EmptyState title="Workspace not found">
            It may have been deleted, or you no longer have access.
          </EmptyState>
        ) : (
          <ErrorState message={workspace.error.message} onRetry={() => void workspace.refetch()} />
        )
      ) : (
        <div className="flex flex-col gap-6">
          <GeneralSection workspace={workspace.data} />
          <MembersSection workspace={workspace.data} />
          {can(workspace.data.role, "members:manage") && (
            <InvitationsSection workspaceId={workspace.data.id} />
          )}
        </div>
      )}
    </div>
  );
}

function GeneralSection({ workspace }: { workspace: WorkspaceDetailDto }) {
  const editable = can(workspace.role, "workspace:update");
  const update = useUpdateWorkspace(workspace.id);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isDirty },
  } = useForm<UpdateWorkspaceInput>({
    resolver: zodResolver(updateWorkspaceSchema),
    defaultValues: { name: workspace.name, slug: workspace.slug },
  });

  useEffect(() => reset({ name: workspace.name, slug: workspace.slug }), [workspace, reset]);

  const onSubmit = handleSubmit(async (values) => {
    try {
      await update.mutateAsync(values);
    } catch (err) {
      if (err instanceof ApiClientError && err.code === "CONFLICT") {
        setError("slug", { message: err.message });
      }
    }
  });

  return (
    <section aria-labelledby="general-heading">
      <Card>
        <CardHeader>
          <CardTitle id="general-heading">General</CardTitle>
        </CardHeader>
        <form onSubmit={onSubmit} noValidate>
          <CardContent className="flex flex-col gap-4">
            {update.isError &&
              !(update.error instanceof ApiClientError && update.error.code === "CONFLICT") && (
                <Alert>{update.error.message}</Alert>
              )}
            {update.isSuccess && !isDirty && <Alert tone="success">Saved.</Alert>}
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField id="name" label="Name" error={errors.name?.message}>
                <Input
                  id="name"
                  disabled={!editable}
                  aria-invalid={!!errors.name}
                  {...register("name")}
                />
              </FormField>
              <FormField id="slug" label="URL" error={errors.slug?.message}>
                <Input
                  id="slug"
                  disabled={!editable}
                  aria-invalid={!!errors.slug}
                  {...register("slug")}
                />
              </FormField>
            </div>
            {!editable && (
              <p className="text-caption text-ink-muted">
                Only admins and the owner can change these.
              </p>
            )}
          </CardContent>
          {editable && (
            <CardFooter className="justify-end">
              <Button type="submit" size="sm" disabled={!isDirty || update.isPending}>
                {update.isPending ? "Saving…" : "Save changes"}
              </Button>
            </CardFooter>
          )}
        </form>
      </Card>
    </section>
  );
}

function MembersSection({ workspace }: { workspace: WorkspaceDetailDto }) {
  const router = useRouter();
  const members = useMembers(workspace.id);
  const me = useMe();
  const remove = useRemoveMember(workspace.id);
  const [pendingRemoval, setPendingRemoval] = useState<{
    member: MemberDto;
    isSelf: boolean;
  } | null>(null);

  const prompt = !pendingRemoval
    ? ""
    : pendingRemoval.isSelf
      ? `Leave ${workspace.name}? You will lose access to its data.`
      : `Remove ${pendingRemoval.member.displayName ?? pendingRemoval.member.email} from ${workspace.name}?`;

  const onRemove = async (member: MemberDto, isSelf: boolean) => {
    await remove.mutateAsync(member.id).catch(() => undefined);
    setPendingRemoval(null);
    if (isSelf) router.replace("/workspaces");
    else void members.refetch();
  };

  return (
    <section aria-labelledby="members-heading">
      <Card>
        <CardHeader>
          <CardTitle id="members-heading">Members</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {remove.isError && <Alert>{remove.error.message}</Alert>}
          {members.isPending ? (
            <Skeleton className="h-24" />
          ) : members.isError ? (
            <ErrorState message={members.error.message} onRetry={() => void members.refetch()} />
          ) : (
            <TableShell>
              <Table>
                <THead>
                  <TR>
                    <TH>Member</TH>
                    <TH>Role</TH>
                    <TH>Joined</TH>
                    <TH className="text-right">
                      <span className="sr-only">Actions</span>
                    </TH>
                  </TR>
                </THead>
                <TBody>
                  {members.data.map((m) => {
                    const isSelf = me.data?.id === m.userId;
                    const removable =
                      m.role !== "owner" && (isSelf || canManageMember(workspace.role, m.role));
                    return (
                      <TR key={m.id}>
                        <TD>
                          <div className="flex flex-col gap-0.5">
                            <span className="font-medium text-ink">
                              {m.displayName ?? m.email}
                              {isSelf && <span className="font-normal text-ink-muted"> (you)</span>}
                            </span>
                            {m.displayName && (
                              <span className="text-caption text-ink-muted">{m.email}</span>
                            )}
                          </div>
                        </TD>
                        <TD>
                          <Badge tone={ROLE_TONE[m.role]}>{m.role}</Badge>
                        </TD>
                        <TD className="tabular whitespace-nowrap text-ink-muted">
                          {new Date(m.joinedAt).toLocaleDateString()}
                        </TD>
                        <TD className="text-right">
                          {removable && (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-critical-ink hover:bg-critical-wash hover:text-critical-ink"
                              disabled={remove.isPending}
                              onClick={() => setPendingRemoval({ member: m, isSelf })}
                            >
                              {isSelf ? "Leave" : "Remove"}
                            </Button>
                          )}
                        </TD>
                      </TR>
                    );
                  })}
                </TBody>
              </Table>
            </TableShell>
          )}
          <p className="text-caption text-ink-muted">
            Inviting members is coming in a later release.
          </p>
        </CardContent>
      </Card>

      <Dialog
        open={pendingRemoval !== null}
        onOpenChange={(open) => {
          if (!open) setPendingRemoval(null);
        }}
      >
        <DialogContent aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>{prompt}</DialogTitle>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="ghost" size="sm" disabled={remove.isPending}>
                Cancel
              </Button>
            </DialogClose>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={remove.isPending}
              onClick={() => {
                if (pendingRemoval) void onRemove(pendingRemoval.member, pendingRemoval.isSelf);
              }}
            >
              {pendingRemoval?.isSelf ? "Leave" : "Remove"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
