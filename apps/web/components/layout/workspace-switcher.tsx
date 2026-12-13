"use client";

import { Check, ChevronsUpDown, Plus } from "lucide-react";
import Link from "next/link";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import type { WorkspaceSummaryDto } from "@/features/workspaces/types";

export function WorkspaceSwitcher({
  workspaceId,
  workspaces,
}: {
  workspaceId?: string;
  workspaces: WorkspaceSummaryDto[] | undefined;
}) {
  const current = workspaces?.find((w) => w.id === workspaceId);
  const label = current?.name ?? (workspaceId ? "Workspace" : "Select workspace");

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          "group flex w-full items-center gap-2.5 rounded-md border border-line bg-white px-2.5 py-2 text-left shadow-soft transition-colors hover:border-line-strong",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
        )}
      >
        <span className="grid size-7 shrink-0 place-items-center rounded-sm bg-brand-wash text-caption font-bold text-brand uppercase">
          {label.slice(0, 1)}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-ui font-semibold text-ink">{label}</span>
          <span className="truncate text-micro text-ink-muted">
            {current ? (current.role === "owner" ? "Owner" : current.role) : "promptRank"}
          </span>
        </span>
        <ChevronsUpDown aria-hidden className="size-3.5 shrink-0 text-ink-muted" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64">
        <DropdownMenuLabel>Workspaces</DropdownMenuLabel>
        {workspaces?.length ? (
          workspaces.map((w) => (
            <DropdownMenuItem key={w.id} asChild>
              <Link href={`/workspaces/${w.id}/businesses`} className="justify-between">
                <span className="truncate">{w.name}</span>
                {w.id === workspaceId && <Check aria-hidden className="size-3.5 text-brand" />}
              </Link>
            </DropdownMenuItem>
          ))
        ) : (
          <p className="px-2.5 py-2 text-caption text-ink-muted">No workspaces yet.</p>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/workspaces">
            <Plus aria-hidden />
            New workspace
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
