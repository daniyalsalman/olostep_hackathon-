"use client";

import { BellOff, CheckCheck, Settings2 } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { NOTIFICATION_TYPE_LABELS, type NotificationType } from "@avp/shared";
import { EmptyState, ErrorState, Skeleton } from "@/components/feedback/states";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useMarkRead, useNotifications, type NotificationDto } from "./hooks";

const TONES: Partial<Record<NotificationType, BadgeTone>> = {
  visibility_decline: "critical",
  recommendation_decline: "critical",
  monitoring_failed: "critical",
  competitor_visibility_increase: "warning",
  prompt_omission: "warning",
  usage_limit_approached: "warning",
  monitoring_completed: "positive",
  report_ready: "positive",
  new_competitor: "brand",
};

function formatDate(value: string) {
  return new Date(value).toLocaleString();
}

export function NotificationsPage({ workspaceId }: { workspaceId: string }) {
  const list = useNotifications(workspaceId);
  const markRead = useMarkRead(workspaceId);

  const items = list.data?.items ?? [];
  const unread = list.data?.unread ?? 0;
  const unreadItems = useMemo(() => items.filter((item) => !item.readAt), [items]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Notifications"
        eyebrow="Monitoring"
        description="Changes promptRank measured in this workspace: visibility moves, competitor entries, finished runs, budgets and reports. Each alert links back to its evidence."
        actions={
          <>
            <Button asChild variant="secondary">
              <Link href={`/workspaces/${workspaceId}/settings/notifications`}>
                <Settings2 aria-hidden />
                Preferences
              </Link>
            </Button>
            <Button
              onClick={() => markRead.mutate(undefined)}
              disabled={markRead.isPending || unread === 0}
            >
              <CheckCheck aria-hidden />
              Mark all read
            </Button>
          </>
        }
      />

      {list.isPending ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-10 w-56" />
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
      ) : list.isError ? (
        <ErrorState message={list.error.message} onRetry={() => void list.refetch()} />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-ui text-ink-variant">
              <span className="tabular font-semibold text-ink">{unread}</span> unread of{" "}
              <span className="tabular font-semibold text-ink">{items.length}</span> notifications
            </p>
            <Badge tone="outline">Delivery follows your preferences</Badge>
          </div>

          <Tabs defaultValue="all">
            <TabsList>
              <TabsTrigger value="all">All ({items.length})</TabsTrigger>
              <TabsTrigger value="unread">Unread ({unread})</TabsTrigger>
            </TabsList>

            <TabsContent value="all">
              <NotificationList
                items={items}
                workspaceId={workspaceId}
                emptyTitle="No notifications yet."
                emptyBody="Alerts appear when a measured change crosses the threshold you configured. Nothing is generated before a run produces evidence."
                onMarkRead={(ids) => markRead.mutate(ids)}
                marking={markRead.isPending}
              />
            </TabsContent>
            <TabsContent value="unread">
              <NotificationList
                items={unreadItems}
                workspaceId={workspaceId}
                emptyTitle="You are all caught up."
                emptyBody="Every notification in this workspace has been read. New changes will appear here after the next run."
                onMarkRead={(ids) => markRead.mutate(ids)}
                marking={markRead.isPending}
              />
            </TabsContent>
          </Tabs>

          <p className="text-caption text-ink-muted">
            Alerts describe observed changes, not causes. Read the linked dashboard before acting on
            one.
          </p>
        </>
      )}
    </div>
  );
}

function NotificationList({
  items,
  workspaceId,
  emptyTitle,
  emptyBody,
  onMarkRead,
  marking,
}: {
  items: NotificationDto[];
  workspaceId: string;
  emptyTitle: string;
  emptyBody: string;
  onMarkRead: (ids: string[]) => void;
  marking: boolean;
}) {
  if (items.length === 0) {
    return (
      <EmptyState title={emptyTitle} icon={<BellOff aria-hidden />}>
        <p>{emptyBody}</p>
      </EmptyState>
    );
  }

  return (
    <Card variant="flush" className="overflow-hidden">
      <ul className="divide-y divide-line">
        {items.map((item) => (
          <li key={item.id} className={item.readAt ? "bg-white/50" : "bg-white"}>
            <div className="flex gap-3 px-4 py-4">
              <span
                aria-hidden
                className={
                  item.readAt
                    ? "mt-1.5 size-2 shrink-0 rounded-full bg-line-strong"
                    : "mt-1.5 size-2 shrink-0 rounded-full bg-brand"
                }
              />
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={TONES[item.notificationType] ?? "neutral"}>
                    {NOTIFICATION_TYPE_LABELS[item.notificationType]}
                  </Badge>
                  {!item.readAt && <span className="text-micro text-brand">Unread</span>}
                  <span className="ml-auto text-caption text-ink-muted">
                    {formatDate(item.createdAt)}
                  </span>
                </div>

                <p className="text-ui font-semibold text-ink">
                  {item.businessId ? (
                    <Link
                      href={`/workspaces/${workspaceId}/businesses/${item.businessId}/visibility`}
                      onClick={() => {
                        if (!item.readAt) onMarkRead([item.id]);
                      }}
                      className="underline-offset-4 hover:underline"
                    >
                      {item.title}
                    </Link>
                  ) : (
                    item.title
                  )}
                </p>
                <p className="text-ui leading-relaxed text-ink-variant">{item.message}</p>

                <div className="mt-1 flex flex-wrap items-center gap-3 text-caption">
                  {item.businessId && (
                    <Link
                      href={`/workspaces/${workspaceId}/businesses/${item.businessId}/visibility`}
                      className="font-semibold text-brand underline-offset-4 hover:underline"
                    >
                      Open visibility
                    </Link>
                  )}
                  {!item.readAt && (
                    <button
                      type="button"
                      disabled={marking}
                      onClick={() => onMarkRead([item.id])}
                      className="font-semibold text-ink-muted underline-offset-4 hover:text-ink hover:underline disabled:opacity-50"
                    >
                      Mark read
                    </button>
                  )}
                </div>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}
