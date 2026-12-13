"use client";

import { Bell } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useMarkRead, useNotifications } from "./hooks";

/** Header bell for the current workspace; hidden outside a workspace. */
export function NotificationBell() {
  const params = useParams<{ workspaceId?: string }>();
  const workspaceId = params.workspaceId;
  if (!workspaceId) return null;
  return <BellMenu workspaceId={workspaceId} />;
}

function BellMenu({ workspaceId }: { workspaceId: string }) {
  const [open, setOpen] = useState(false);
  const list = useNotifications(workspaceId);
  const markRead = useMarkRead(workspaceId);
  const unread = list.data?.unread ?? 0;

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button
          size="icon"
          variant="ghost"
          aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
          className="relative"
        >
          <Bell aria-hidden />
          {unread > 0 && (
            <span className="absolute -top-0.5 -right-0.5 grid min-w-4 place-items-center rounded-full bg-brand px-1 text-[9px] leading-4 font-bold text-on-brand tabular">
              {unread > 99 ? "99+" : unread}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[22rem] p-0">
        <div className="flex items-center justify-between gap-2 border-b border-line px-3.5 py-2.5">
          <span className="text-ui font-semibold text-ink">Notifications</span>
          <div className="flex items-center gap-3 text-caption">
            {unread > 0 && (
              <button
                type="button"
                className="font-semibold text-brand underline-offset-4 hover:underline"
                onClick={() => markRead.mutate(undefined)}
              >
                Mark all read
              </button>
            )}
            <Link
              className="text-ink-muted underline-offset-4 hover:text-ink hover:underline"
              href={`/workspaces/${workspaceId}/settings/notifications`}
              onClick={() => setOpen(false)}
            >
              Preferences
            </Link>
          </div>
        </div>
        <ul className="max-h-[24rem] divide-y divide-line overflow-y-auto">
          {list.data?.items.length ? (
            list.data.items.map((n) => (
              <li key={n.id} className={n.readAt ? "opacity-65" : ""}>
                <div className="flex items-start gap-2.5 px-3.5 py-3">
                  {!n.readAt ? (
                    <span
                      aria-label="Unread"
                      className="mt-1.5 size-2 shrink-0 rounded-full bg-brand"
                    />
                  ) : (
                    <span className="mt-1.5 size-2 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <p className="text-ui font-semibold text-ink">
                      {n.businessId ? (
                        <Link
                          href={`/workspaces/${workspaceId}/businesses/${n.businessId}/visibility`}
                          onClick={() => {
                            if (!n.readAt) markRead.mutate([n.id]);
                            setOpen(false);
                          }}
                          className="underline-offset-4 hover:underline"
                        >
                          {n.title}
                        </Link>
                      ) : (
                        n.title
                      )}
                    </p>
                    <p className="mt-0.5 text-caption leading-relaxed text-ink-variant">
                      {n.message}
                    </p>
                    <p className="mt-1 text-micro text-ink-muted">
                      {new Date(n.createdAt).toLocaleString()}
                    </p>
                  </div>
                </div>
              </li>
            ))
          ) : (
            <li className="px-4 py-10 text-center text-ui text-ink-muted">
              {list.isPending ? "Loading…" : "No notifications yet."}
            </li>
          )}
        </ul>
        <DropdownMenuSeparator className="mx-0 my-0" />
        <Link
          href={`/workspaces/${workspaceId}/notifications`}
          onClick={() => setOpen(false)}
          className="block px-3.5 py-2.5 text-center text-caption font-semibold text-brand hover:bg-brand-wash"
        >
          Open notification centre
        </Link>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
