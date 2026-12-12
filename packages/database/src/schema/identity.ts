import { sql } from "drizzle-orm";
import { check, index, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { memberStatus, workspaceRole } from "./enums";

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  // Maintained by the app.set_updated_at trigger (migration 0003), not by the client, so that
  // column-scoped UPDATE grants for end users do not need to include it.
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
};

/**
 * Application profile for a Supabase Auth identity. Rows are created by a trigger on auth.users
 * (migration 0002_security), so a profile exists for every authenticated user.
 */
export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    authUserId: uuid("auth_user_id").notNull(),
    email: text("email").notNull(),
    displayName: text("display_name"),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("users_auth_user_id_key").on(t.authUserId),
    check("users_display_name_length", sql`char_length(${t.displayName}) <= 100`),
  ],
).enableRLS();

export const workspaces = pgTable(
  "workspaces",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    ownerUserId: uuid("owner_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    ...timestamps,
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (t) => [
    check("workspaces_name_length", sql`char_length(${t.name}) between 1 and 100`),
    check("workspaces_slug_format", sql`${t.slug} ~ '^[a-z0-9][a-z0-9-]{1,46}[a-z0-9]$'`),
    // Slugs are unique among live workspaces; a soft-deleted workspace frees its slug.
    uniqueIndex("workspaces_slug_live_key")
      .on(t.slug)
      .where(sql`${t.deletedAt} is null`),
    index("workspaces_owner_idx").on(t.ownerUserId),
  ],
).enableRLS();

export const workspaceMembers = pgTable(
  "workspace_members",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: workspaceRole("role").notNull(),
    status: memberStatus("status").notNull().default("active"),
    invitedAt: timestamp("invited_at", { withTimezone: true }),
    joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("workspace_members_workspace_user_key").on(t.workspaceId, t.userId),
    index("workspace_members_user_idx").on(t.userId),
  ],
).enableRLS();

export const workspaceInvitations = pgTable(
  "workspace_invitations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    role: workspaceRole("role").notNull(),
    /** SHA-256 of the invitation token; the token itself is only ever sent to the invitee. */
    tokenHash: text("token_hash").notNull(),
    invitedBy: uuid("invited_by").references(() => users.id, { onDelete: "set null" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // Ownership is never granted by invitation; it is transferred explicitly.
    check("workspace_invitations_not_owner", sql`${t.role} <> 'owner'`),
    uniqueIndex("workspace_invitations_token_hash_key").on(t.tokenHash),
    index("workspace_invitations_workspace_idx").on(t.workspaceId),
  ],
).enableRLS();
