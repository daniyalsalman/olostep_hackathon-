import type { SQL } from "drizzle-orm";
import type { Database } from "./client";

/**
 * Executes raw SQL and returns its rows. postgres-js returns an array-like result while PGlite
 * returns `{ rows }`; this normalizes both so repositories stay driver-agnostic.
 */
export async function queryRows<T extends Record<string, unknown>>(
  db: Database,
  query: SQL,
): Promise<T[]> {
  const result: unknown = await db.execute(query);
  if (Array.isArray(result)) return result as T[];
  if (result && typeof result === "object" && "rows" in result && Array.isArray(result.rows)) {
    return result.rows as T[];
  }
  throw new Error("Unrecognized raw query result shape");
}
