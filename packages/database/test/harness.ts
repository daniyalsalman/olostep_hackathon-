import { PGlite } from "@electric-sql/pglite";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { fileURLToPath } from "node:url";
import type { Database } from "../src/client";
import { queryRows } from "../src/raw";
import * as schema from "../src/schema";

/**
 * Minimal stand-in for the parts of Supabase our migrations depend on: the `anon`,
 * `authenticated` and `service_role` roles, `auth.users`, `auth.uid()` (same definition as
 * Supabase) and Supabase's broad default grants on `public`, so our explicit REVOKEs are exercised.
 */
const SUPABASE_STUB = `
  CREATE ROLE anon NOLOGIN;
  CREATE ROLE authenticated NOLOGIN;
  CREATE ROLE service_role NOLOGIN BYPASSRLS;
  CREATE SCHEMA auth;
  CREATE TABLE auth.users (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    email text,
    raw_user_meta_data jsonb NOT NULL DEFAULT '{}'::jsonb
  );
  CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
    SELECT coalesce(
      nullif(current_setting('request.jwt.claim.sub', true), ''),
      (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')
    )::uuid
  $$;
  GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;
  GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
  GRANT EXECUTE ON FUNCTION auth.uid() TO anon, authenticated, service_role;
  ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
`;

const migrationsFolder = fileURLToPath(new URL("../migrations", import.meta.url));

export interface TestDatabase {
  client: PGlite;
  /** Privileged (superuser) connection: bypasses RLS, like server/worker code. */
  db: Database;
  /** Simulates Supabase sign-up; returns the auth user id. */
  signUp(email: string, displayName?: string): Promise<string>;
  /** Profile id (public.users.id) for an auth user id. */
  profileId(authUserId: string): Promise<string>;
  close(): Promise<void>;
}

export async function createTestDatabase(): Promise<TestDatabase> {
  const client = new PGlite();
  await client.exec(SUPABASE_STUB);
  const db = drizzle(client, { schema }) as unknown as Database;
  await migrate(drizzle(client, { schema }), { migrationsFolder });

  return {
    client,
    db,
    async signUp(email, displayName) {
      const meta = JSON.stringify(displayName ? { display_name: displayName } : {});
      const [row] = await queryRows<{ id: string }>(
        db,
        sql`insert into auth.users (email, raw_user_meta_data) values (${email}, ${meta}::jsonb) returning id`,
      );
      if (!row) throw new Error("sign up failed");
      return row.id;
    },
    async profileId(authUserId) {
      const [row] = await queryRows<{ id: string }>(
        db,
        sql`select id from public.users where auth_user_id = ${authUserId}`,
      );
      if (!row) throw new Error("no profile");
      return row.id;
    },
    close: () => client.close(),
  };
}
