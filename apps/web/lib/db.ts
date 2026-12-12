import "server-only";
import { createDatabase, type Database } from "@avp/database";
import { serverEnv } from "./env";

const globalForDb = globalThis as unknown as { avpDb?: Database };

/** Shared pool per server instance (cached on globalThis to survive dev hot reloads). */
export function getDb(): Database {
  globalForDb.avpDb ??= createDatabase(serverEnv().DATABASE_URL, { max: 5 }).db;
  return globalForDb.avpDb;
}
