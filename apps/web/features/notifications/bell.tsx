"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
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
  const ref = useRef<HTMLDivElement>(null);
  const list = useNotifications(workspaceId);
  const markRead = useMarkRead(workspaceId);
  const unread = list.data?.unread ?? 0;

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <Button
        size="sm"
        variant="ghost"
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <Bell aria-hidden />
        {unread > 0 && (
          <span className="rounded-full bg-red-600 px-1.5 text-xs font-medium text-white tabular-nums">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </Button>
      {open && (
        <div className="bg-background absolute right-0 z-20 mt-2 w-80 rounded-lg border shadow-lg">
          <div className="flex items-center justify-between border-b px-3 py-2">
            <span className="text-sm font-medium">Notifications</span>
            <div className="flex gap-2 text-xs">
              {unread > 0 && (
                <button
                  className="underline-offset-4 hover:underline"
                  onClick={() => markRead.mutate(undefined)}
                >
                  Mark all read
                </button>
              )}
              <Link
                className="underline-offset-4 hover:underline"
                href={`/workspaces/${workspaceId}/settings/notifications`}
                onClick={() => setOpen(false)}
              >
                Preferences
              </Link>
            </div>
          </div>
          <ul className="max-h-96 divide-y overflow-y-auto">
            {list.data?.items.length ? (
              list.data.items.map((n) => (
                <li key={n.id} className={`px-3 py-2 text-sm ${n.readAt ? "opacity-70" : ""}`}>
                  <div className="flex items-start gap-2">
                    {!n.readAt && (
                      <span
                        aria-label="Unread"
                        className="mt-1.5 size-2 shrink-0 rounded-full bg-blue-600"
                      />
                    )}
                    <div className="min-w-0">
                      <p className="font-medium">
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
                      <p className="text-muted-foreground">{n.message}</p>
                      <p className="text-muted-foreground mt-0.5 text-xs">
                        {new Date(n.createdAt).toLocaleString()}
                      </p>
                    </div>
                  </div>
                </li>
              ))
            ) : (
              <li className="text-muted-foreground px-3 py-6 text-center text-sm">
                {list.isPending ? "Loading…" : "No notifications yet."}
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
