"use client";

import { createWorkspaceSchema, type CreateWorkspaceInput } from "@avp/validation";
import { zodResolver } from "@hookform/resolvers/zod";
import { ChevronRight, Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { EmptyState, ErrorState, Skeleton } from "@/components/feedback/states";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { ApiClientError } from "@/lib/api/client";
import { useCreateWorkspace, useWorkspaces } from "./hooks";

const ROLE_LABEL = {
  owner: "Owner",
  admin: "Admin",
  analyst: "Analyst",
  viewer: "Viewer",
} as const;

export function WorkspaceList() {
  const { data, isPending, isError, error, refetch } = useWorkspaces();
  const [creating, setCreating] = useState(false);

  return (
    <section className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Workspaces</h1>
          <p className="text-sm text-muted-foreground">
            Each workspace keeps its businesses and visibility data separate.
          </p>
        </div>
        {!creating && (
          <Button size="sm" onClick={() => setCreating(true)}>
            <Plus aria-hidden /> New workspace
          </Button>
        )}
      </div>

      {creating && <CreateWorkspaceForm onDone={() => setCreating(false)} />}

      {isPending ? (
        <div className="flex flex-col gap-2" aria-busy>
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
        </div>
      ) : isError ? (
        <ErrorState message={error.message} onRetry={() => void refetch()} />
      ) : data.length === 0 ? (
        !creating && (
          <EmptyState title="No workspaces yet">
            Create one to start measuring how AI assistants see your business.
          </EmptyState>
        )
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border">
          {data.map((ws) => (
            <li key={ws.id}>
              <Link
                href={`/workspaces/${ws.id}/businesses`}
                className="flex items-center justify-between px-4 py-3 hover:bg-muted focus-visible:bg-muted"
              >
                <div className="flex flex-col">
                  <span className="text-sm font-medium">{ws.name}</span>
                  <span className="font-mono text-xs text-muted-foreground">{ws.slug}</span>
                </div>
                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                  {ROLE_LABEL[ws.role]}
                  <ChevronRight aria-hidden className="size-4" />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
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
    <form
      onSubmit={onSubmit}
      className="flex flex-col gap-4 rounded-lg border border-border p-4"
      noValidate
    >
      {otherError && <Alert>{otherError}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2">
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
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" size="sm" disabled={create.isPending}>
          {create.isPending ? "Creating…" : "Create workspace"}
        </Button>
      </div>
    </form>
  );
}
