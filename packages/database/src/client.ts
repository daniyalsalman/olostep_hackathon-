import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

export type Schema = typeof schema;

/** Any Drizzle Postgres database or transaction bound to our schema (postgres-js, PGlite, ...). */
export type Database = PgDatabase<PgQueryResultHKT, Schema>;

export interface CreateDatabaseOptions {
  /** Max pool size. Keep small on serverless (Vercel); larger for the worker. */
  max?: number;
}

/**
 * Privileged connection (table owner: bypasses RLS). Use it directly only in trusted server/worker
 * code that scopes every query by workspace; use `withUserContext` for user-initiated access.
 */
export function createDatabase(url: string, { max = 5 }: CreateDatabaseOptions = {}) {
  // `prepare: false` keeps compatibility with Supabase's transaction-mode pooler.
  const client = postgres(url, { max, prepare: false });
  const db = drizzle(client, { schema });
  return { db, close: () => client.end({ timeout: 5 }) };
}
