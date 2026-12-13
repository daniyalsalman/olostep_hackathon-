"use client";

import { LogOut, Settings, UserRound } from "lucide-react";
import Link from "next/link";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

function initials(name: string | null | undefined, email: string | undefined) {
  const source = name?.trim() || email?.split("@")[0] || "?";
  const parts = source.split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0]![0]! + parts[1]![0]!).toUpperCase();
  return source.slice(0, 2).toUpperCase();
}

export function AccountMenu({
  name,
  email,
  workspaceId,
}: {
  name?: string | null;
  email?: string;
  workspaceId?: string;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Account menu"
        className="flex w-full items-center gap-2.5 rounded-md px-1.5 py-1.5 text-left transition-colors hover:bg-ink/[0.04] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      >
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-ink text-micro font-bold text-canvas">
          {initials(name, email)}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-caption font-semibold text-ink">
            {name || email?.split("@")[0] || "Account"}
          </span>
          <span className="truncate text-micro text-ink-muted">{email ?? ""}</span>
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" side="top" className="w-60">
        <DropdownMenuLabel>Signed in as</DropdownMenuLabel>
        <p className="truncate px-2.5 pb-1.5 text-caption text-ink-muted">{email}</p>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/workspaces">
            <UserRound aria-hidden />
            All workspaces
          </Link>
        </DropdownMenuItem>
        {workspaceId && (
          <DropdownMenuItem asChild>
            <Link href={`/workspaces/${workspaceId}/settings`}>
              <Settings aria-hidden />
              Workspace settings
            </Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <form action="/auth/sign-out" method="post">
          <DropdownMenuItem asChild>
            <button
              type="submit"
              className="flex w-full cursor-pointer items-center gap-2 rounded-sm px-2.5 py-2 text-left text-ui text-ink-variant outline-none select-none hover:bg-ink/[0.05] hover:text-ink focus:bg-ink/[0.05]"
            >
              <LogOut aria-hidden className="size-4 text-ink-muted" />
              Sign out
            </button>
          </DropdownMenuItem>
        </form>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
