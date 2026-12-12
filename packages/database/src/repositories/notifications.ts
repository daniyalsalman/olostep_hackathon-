import {
  DEFAULT_ALERT_THRESHOLDS,
  NOTIFICATION_DEFAULTS,
  NOTIFICATION_TYPES,
  type AlertCandidate,
  type NotificationType,
} from "@avp/shared";
import { and, desc, eq, inArray, isNull, lt, ne, sql } from "drizzle-orm";
import type { Database } from "../client";
import {
  alertSettings,
  businesses,
  monitoringRuns,
  notificationPreferences,
  notifications,
  users,
  workspaceMembers,
} from "../schema";

export interface AlertSettingsInput {
  enabled: boolean;
  minSample: number;
  changePoints: number;
}

const DEFAULT_SETTINGS: AlertSettingsInput = { enabled: true, ...DEFAULT_ALERT_THRESHOLDS };

// ---------------------------------------------------------------------------------------------
// Worker-only (privileged connection; every query is scoped explicitly)
// ---------------------------------------------------------------------------------------------

export async function loadAlertSettings(db: Database, businessId: string) {
  const [row] = await db
    .select({
      enabled: alertSettings.enabled,
      minSample: alertSettings.minSample,
      changePoints: alertSettings.changePoints,
    })
    .from(alertSettings)
    .where(eq(alertSettings.businessId, businessId));
  return row ?? DEFAULT_SETTINGS;
}

/** The latest earlier finished run of the same business and configuration (comparable sample). */
export async function findPreviousComparableRun(db: Database, runId: string) {
  const [run] = await db
    .select({
      businessId: monitoringRuns.businessId,
      configHash: monitoringRuns.configHash,
      createdAt: monitoringRuns.createdAt,
    })
    .from(monitoringRuns)
    .where(eq(monitoringRuns.id, runId));
  if (!run) return null;
  const [prev] = await db
    .select({ id: monitoringRuns.id })
    .from(monitoringRuns)
    .where(
      and(
        eq(monitoringRuns.businessId, run.businessId),
        eq(monitoringRuns.configHash, run.configHash),
        inArray(monitoringRuns.status, ["completed", "partially_completed"]),
        lt(monitoringRuns.createdAt, run.createdAt),
        ne(monitoringRuns.id, runId),
      ),
    )
    .orderBy(desc(monitoringRuns.createdAt))
    .limit(1);
  return prev?.id ?? null;
}

/**
 * Fans alerts out to every active workspace member according to their preferences. Duplicate
 * (user, dedup_key) pairs are ignored, so re-evaluating a run never notifies twice.
 */
export async function notifyWorkspace(
  db: Database,
  scope: { workspaceId: string; businessId: string | null },
  candidates: AlertCandidate[],
) {
  if (candidates.length === 0) return { created: 0, emailPending: 0 };
  const members = await db
    .select({ userId: workspaceMembers.userId })
    .from(workspaceMembers)
    .where(
      and(
        eq(workspaceMembers.workspaceId, scope.workspaceId),
        eq(workspaceMembers.status, "active"),
      ),
    );
  if (members.length === 0) return { created: 0, emailPending: 0 };
  const prefs = await db
    .select({
      userId: notificationPreferences.userId,
      type: notificationPreferences.notificationType,
      inApp: notificationPreferences.inApp,
      email: notificationPreferences.email,
    })
    .from(notificationPreferences)
    .where(eq(notificationPreferences.workspaceId, scope.workspaceId));
  const prefOf = (userId: string, type: NotificationType) =>
    prefs.find((p) => p.userId === userId && p.type === type) ?? NOTIFICATION_DEFAULTS[type];

  const rows = members.flatMap((m) =>
    candidates.flatMap((c) => {
      const p = prefOf(m.userId, c.type);
      if (!p.inApp && !p.email) return [];
      return [
        {
          workspaceId: scope.workspaceId,
          userId: m.userId,
          businessId: scope.businessId,
          notificationType: c.type,
          title: c.title,
          message: c.message,
          metadata: c.metadata,
          dedupKey: c.dedupKey,
          // Email-only recipients still get a row (marked read) so delivery stays auditable.
          readAt: p.inApp ? null : sql`now()`,
          emailStatus: p.email ? ("pending" as const) : null,
        },
      ];
    }),
  );
  if (rows.length === 0) return { created: 0, emailPending: 0 };
  const inserted = await db
    .insert(notifications)
    .values(rows)
    .onConflictDoNothing()
    .returning({ emailStatus: notifications.emailStatus });
  return {
    created: inserted.length,
    emailPending: inserted.filter((r) => r.emailStatus === "pending").length,
  };
}

export function pendingNotificationEmails(db: Database, limit = 50) {
  return db
    .select({
      id: notifications.id,
      to: users.email,
      title: notifications.title,
      message: notifications.message,
      workspaceId: notifications.workspaceId,
      businessId: notifications.businessId,
      businessName: businesses.name,
      notificationType: notifications.notificationType,
      metadata: notifications.metadata,
    })
    .from(notifications)
    .innerJoin(users, eq(users.id, notifications.userId))
    .leftJoin(businesses, eq(businesses.id, notifications.businessId))
    .where(eq(notifications.emailStatus, "pending"))
    .orderBy(notifications.createdAt)
    .limit(limit);
}

export async function markNotificationEmail(
  db: Database,
  id: string,
  status: "sent" | "failed" | "skipped",
  error?: string,
) {
  await db
    .update(notifications)
    .set({ emailStatus: status, emailError: error?.slice(0, 500) ?? null })
    .where(and(eq(notifications.id, id), eq(notifications.emailStatus, "pending")));
}

// ---------------------------------------------------------------------------------------------
// Member-facing (call inside withUserContext; RLS limits rows to the caller's own)
// ---------------------------------------------------------------------------------------------

export async function listMyNotifications(tx: Database, workspaceId: string, limit = 30) {
  const [items, [count]] = await Promise.all([
    tx
      .select({
        id: notifications.id,
        businessId: notifications.businessId,
        notificationType: notifications.notificationType,
        title: notifications.title,
        message: notifications.message,
        metadata: notifications.metadata,
        readAt: notifications.readAt,
        createdAt: notifications.createdAt,
      })
      .from(notifications)
      .where(eq(notifications.workspaceId, workspaceId))
      .orderBy(desc(notifications.createdAt))
      .limit(limit),
    tx
      .select({ unread: sql<number>`count(*)::int` })
      .from(notifications)
      .where(and(eq(notifications.workspaceId, workspaceId), isNull(notifications.readAt))),
  ]);
  return { items, unread: count?.unread ?? 0 };
}

/** Marks the caller's notifications read: the given IDs, or all when `ids` is omitted. */
export async function markMyNotificationsRead(tx: Database, workspaceId: string, ids?: string[]) {
  const rows = await tx
    .update(notifications)
    .set({ readAt: sql`now()` })
    .where(
      and(
        eq(notifications.workspaceId, workspaceId),
        isNull(notifications.readAt),
        ids ? inArray(notifications.id, ids) : undefined,
      ),
    )
    .returning({ id: notifications.id });
  return rows.length;
}

export async function getMyNotificationPreferences(tx: Database, workspaceId: string) {
  const stored = await tx
    .select({
      type: notificationPreferences.notificationType,
      inApp: notificationPreferences.inApp,
      email: notificationPreferences.email,
    })
    .from(notificationPreferences)
    .where(eq(notificationPreferences.workspaceId, workspaceId));
  return NOTIFICATION_TYPES.map((type) => {
    const s = stored.find((p) => p.type === type);
    return { type, ...(s ? { inApp: s.inApp, email: s.email } : NOTIFICATION_DEFAULTS[type]) };
  });
}

export async function setMyNotificationPreferences(
  tx: Database,
  workspaceId: string,
  userId: string,
  prefs: Array<{ type: NotificationType; inApp: boolean; email: boolean }>,
) {
  if (prefs.length === 0) return;
  await tx
    .insert(notificationPreferences)
    .values(
      prefs.map((p) => ({
        workspaceId,
        userId,
        notificationType: p.type,
        inApp: p.inApp,
        email: p.email,
      })),
    )
    .onConflictDoUpdate({
      target: [
        notificationPreferences.workspaceId,
        notificationPreferences.userId,
        notificationPreferences.notificationType,
      ],
      set: { inApp: sql`excluded.in_app`, email: sql`excluded.email` },
    });
}

export async function getAlertSettings(tx: Database, businessId: string) {
  const [row] = await tx
    .select({
      enabled: alertSettings.enabled,
      minSample: alertSettings.minSample,
      changePoints: alertSettings.changePoints,
    })
    .from(alertSettings)
    .where(eq(alertSettings.businessId, businessId));
  return row ?? DEFAULT_SETTINGS;
}

export async function saveAlertSettings(
  tx: Database,
  workspaceId: string,
  businessId: string,
  input: AlertSettingsInput,
) {
  await tx
    .insert(alertSettings)
    .values({ workspaceId, businessId, ...input })
    .onConflictDoUpdate({
      target: alertSettings.businessId,
      set: {
        enabled: input.enabled,
        minSample: input.minSample,
        changePoints: input.changePoints,
      },
    });
  return getAlertSettings(tx, businessId);
}

/** The caller's profile id (users.id) inside withUserContext. */
export async function currentProfileId(tx: Database) {
  const [row] = await tx
    .select({ id: sql<string | null>`app.current_user_id()` })
    .from(sql`(select 1) as one`);
  return row?.id ?? null;
}
