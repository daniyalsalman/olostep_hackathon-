"use client";

import { can, canManageMember } from "@avp/auth";
import { updateWorkspaceSchema, type UpdateWorkspaceInput } from "@avp/validation";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { EmptyState, ErrorState, Skeleton } from "@/components/feedback/states";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { ApiClientError } from "@/lib/api/client";
import { InvitationsSection } from "./invitations-section";
import { useMe, useMembers, useRemoveMember, useUpdateWorkspace, useWorkspace } from "./hooks";
import type { MemberDto, WorkspaceDetailDto } from "./types";

export function WorkspaceSettings({ workspaceId }: { workspaceId: string }) {
  const workspace = useWorkspace(workspaceId);

  return (
    <div className="flex flex-col gap-8">
      <Link
        href="/workspaces"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft aria-hidden className="size-4" /> All workspaces
      </Link>
      {workspace.isPending ? (
        <Skeleton className="h-40" />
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
        <>
          <GeneralSection workspace={workspace.data} />
          <MembersSection workspace={workspace.data} />
          {can(workspace.data.role, "members:manage") && (
            <InvitationsSection workspaceId={workspace.data.id} />
          )}
        </>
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
    <section aria-labelledby="general-heading" className="flex flex-col gap-4">
      <div>
        <h1 id="general-heading" className="text-xl font-semibold">
          {workspace.name}
        </h1>
        <p className="text-sm text-muted-foreground">Workspace settings</p>
      </div>
      <form
        onSubmit={onSubmit}
        className="flex flex-col gap-4 rounded-lg border border-border p-4"
        noValidate
      >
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
        {editable ? (
          <div className="flex justify-end">
            <Button type="submit" size="sm" disabled={!isDirty || update.isPending}>
              {update.isPending ? "Saving…" : "Save changes"}
            </Button>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">
            Only admins and the owner can change these.
          </p>
        )}
      </form>
    </section>
  );
}

function MembersSection({ workspace }: { workspace: WorkspaceDetailDto }) {
  const router = useRouter();
  const members = useMembers(workspace.id);
  const me = useMe();
  const remove = useRemoveMember(workspace.id);

  const onRemove = async (member: MemberDto, isSelf: boolean) => {
    const prompt = isSelf
      ? `Leave ${workspace.name}? You will lose access to its data.`
      : `Remove ${member.displayName ?? member.email} from ${workspace.name}?`;
    if (!window.confirm(prompt)) return;
    await remove.mutateAsync(member.id).catch(() => undefined);
    if (isSelf) router.replace("/workspaces");
    else void members.refetch();
  };

  return (
    <section aria-labelledby="members-heading" className="flex flex-col gap-3">
      <h2 id="members-heading" className="text-sm font-medium">
        Members
      </h2>
      {remove.isError && <Alert>{remove.error.message}</Alert>}
      {members.isPending ? (
        <Skeleton className="h-24" />
      ) : members.isError ? (
        <ErrorState message={members.error.message} onRetry={() => void members.refetch()} />
      ) : (
        <table className="w-full overflow-hidden rounded-lg border border-border text-sm">
          <thead className="bg-muted text-left text-xs text-muted-foreground">
            <tr>
              <th className="px-4 py-2 font-medium">Member</th>
              <th className="px-4 py-2 font-medium">Role</th>
              <th className="px-4 py-2 font-medium">Joined</th>
              <th className="px-4 py-2">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {members.data.map((m) => {
              const isSelf = me.data?.id === m.userId;
              const removable =
                m.role !== "owner" && (isSelf || canManageMember(workspace.role, m.role));
              return (
                <tr key={m.id}>
                  <td className="px-4 py-2">
                    <div className="flex flex-col">
                      <span>
                        {m.displayName ?? m.email}
                        {isSelf && <span className="text-muted-foreground"> (you)</span>}
                      </span>
                      {m.displayName && (
                        <span className="text-xs text-muted-foreground">{m.email}</span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-2 capitalize">{m.role}</td>
                  <td className="px-4 py-2 text-muted-foreground tabular-nums">
                    {new Date(m.joinedAt).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-2 text-right">
                    {removable && (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={remove.isPending}
                        onClick={() => void onRemove(m, isSelf)}
                      >
                        {isSelf ? "Leave" : "Remove"}
                      </Button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      <p className="text-xs text-muted-foreground">
        Inviting members is coming in a later release.
      </p>
    </section>
  );
}
