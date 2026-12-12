import { sql } from "drizzle-orm";
import type { Database } from "./client";

export interface UserContext {
  /** Supabase Auth user id (JWT `sub`), taken from a server-verified session, never from input. */
  authUserId: string;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Runs `fn` in a transaction as the Supabase `authenticated` role with the user's JWT claims set,
 * so PostgreSQL RLS policies apply exactly as they would for a direct Supabase client request.
 * Settings are transaction-local and cannot leak into pooled connections.
 */
export async function withUserContext<T>(
  db: Database,
  ctx: UserContext,
  fn: (tx: Database) => Promise<T>,
): Promise<T> {
  if (!UUID_RE.test(ctx.authUserId)) throw new Error("withUserContext: invalid auth user id");
  const claims = JSON.stringify({ sub: ctx.authUserId, role: "authenticated" });
  return db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('request.jwt.claims', ${claims}, true), set_config('request.jwt.claim.sub', ${ctx.authUserId}, true)`,
    );
    await tx.execute(sql`set local role authenticated`);
    return fn(tx);
  });
}
