"use client";

import { createWorkspaceSchema, type CreateWorkspaceInput } from "@avp/validation";
import { zodResolver } from "@hookform/resolvers/zod";
import { ChevronRight, Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { EmptyState, ErrorState, Skeleton } from "@/components/feedback/states";
import { Alert } from "@/components/ui/alert";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { ApiClientError } from "@/lib/api/client";
import { useCreateWorkspace, useWorkspaces } from "./hooks";

const ROLE_LABEL = {
  owner: "Owner",
  admin: "Admin",
  analyst: "Analyst",
  viewer: "Viewer",
} as const;

const ROLE_TONE: Record<keyof typeof ROLE_LABEL, BadgeTone> = {
  owner: "brand",
  admin: "neutral",
  analyst: "neutral",
  viewer: "outline",
};

export function WorkspaceList() {
  const { data, isPending, isError, error, refetch } = useWorkspaces();
  const [creating, setCreating] = useState(false);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Workspaces"
        description="Each workspace keeps its businesses and visibility data separate."
        actions={
          <Button onClick={() => setCreating(true)}>
            <Plus aria-hidden /> New workspace
          </Button>
        }
      />

      {isPending ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-busy>
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
        </div>
      ) : isError ? (
        <ErrorState message={error.message} onRetry={() => void refetch()} />
      ) : data.length === 0 ? (
        <EmptyState title="No workspaces yet">
          Create one to start measuring how AI assistants see your business.
        </EmptyState>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {data.map((ws) => (
            <li key={ws.id}>
              <Link
                href={`/workspaces/${ws.id}/businesses`}
                className="group block h-full rounded-lg focus-visible:outline-2 focus-visible:outline-brand"
              >
                <Card className="flex h-full flex-col justify-between gap-6 p-5 transition-[border-color,box-shadow] duration-200 group-hover:border-line-strong group-hover:shadow-lift">
                  <div className="flex min-w-0 flex-col gap-1">
                    <span className="truncate text-lead font-semibold text-ink">{ws.name}</span>
                    <span className="truncate font-mono text-caption text-ink-muted">
                      {ws.slug}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <Badge tone={ROLE_TONE[ws.role]}>{ROLE_LABEL[ws.role]}</Badge>
                    <ChevronRight
                      aria-hidden
                      className="size-4 shrink-0 text-ink-muted transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-brand"
                    />
                  </div>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New workspace</DialogTitle>
            <DialogDescription>
              Each workspace keeps its businesses and visibility data separate.
            </DialogDescription>
          </DialogHeader>
          <CreateWorkspaceForm onDone={() => setCreating(false)} />
        </DialogContent>
      </Dialog>
    </div>
  );
}

function CreateWorkspaceForm({ onDone }: { onDone: () => void }) {
  const create = useCreateWorkspace();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<CreateWorkspaceInput>({ resolver: zodResolver(createWorkspaceSchema) });

  const onSubmit = handleSubmit(async (values) => {
    const input = { name: values.name, ...(values.slug ? { slug: values.slug } : {}) };
    try {
      await create.mutateAsync(input);
      onDone();
    } catch (err) {
      if (err instanceof ApiClientError && err.code === "CONFLICT") {
        setError("slug", { message: err.message });
      }
    }
  });

  const otherError =
    create.error instanceof ApiClientError && create.error.code !== "CONFLICT"
      ? create.error.message
      : null;

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      {otherError && <Alert>{otherError}</Alert>}
      <FormField id="ws-name" label="Name" error={errors.name?.message}>
        <Input
          id="ws-name"
          autoFocus
          aria-invalid={!!errors.name}
          aria-describedby={errors.name ? "ws-name-error" : undefined}
          {...register("name")}
        />
      </FormField>
      <FormField
        id="ws-slug"
        label="URL (optional)"
        error={errors.slug?.message}
        hint="Derived from the name if left blank."
      >
        <Input
          id="ws-slug"
          placeholder="acme-dental"
          aria-invalid={!!errors.slug}
          aria-describedby={errors.slug ? "ws-slug-error" : undefined}
          {...register("slug", { setValueAs: (v: string) => (v?.trim() ? v.trim() : undefined) })}
        />
      </FormField>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={create.isPending}>
          {create.isPending ? "Creating…" : "Create workspace"}
        </Button>
      </div>
    </form>
  );
}
