import { and, desc, eq, isNull, max, sql } from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";
import type { Database } from "../client";
import { queryRows } from "../raw";
import {
  brandAliases,
  businesses,
  businessIdentifiers,
  businessLocations,
  businessProducts,
  businessProfiles,
  businessServices,
  type BusinessAudience,
} from "../schema";

/**
 * Business profile data access. Call inside withUserContext: RLS limits reads to members and
 * writes to admins. Collections replaced through the API only touch user-sourced rows, so values
 * inferred by research are never silently discarded.
 */

type AliasType = (typeof brandAliases.$inferInsert)["aliasType"];
type IdentifierType = (typeof businessIdentifiers.$inferInsert)["identifierType"];

export interface BusinessFields {
  name: string;
  legalName?: string | null;
  website?: string | null;
  description?: string | null;
  industry?: string | null;
  category?: string | null;
  businessType?: string | null;
  businessModel?: "b2b" | "b2c" | "both" | null;
  operatingScope?: "local" | "regional" | "national" | "international" | null;
  yearEstablished?: number | null;
  country?: string | null;
  defaultLanguage?: string;
  languages?: string[];
  serviceAreas?: string[];
  audience?: BusinessAudience;
  profileStatus?: "draft" | "active" | "archived";
}

export interface LocationFields {
  label?: string | null;
  address?: string | null;
  city?: string | null;
  region?: string | null;
  postalCode?: string | null;
  country?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  isPrimary?: boolean;
}
export interface OfferingFields {
  name: string;
  description?: string | null;
  category?: string | null;
  priceRange?: string | null;
}
export interface AliasFields {
  alias: string;
  aliasType: AliasType;
}
export interface IdentifierFields {
  identifierType: IdentifierType;
  identifierValue: string;
}

export interface BusinessCollections {
  locations?: LocationFields[];
  services?: OfferingFields[];
  products?: OfferingFields[];
  aliases?: AliasFields[];
  identifiers?: IdentifierFields[];
}

const COLLECTION_TABLES = {
  locations: businessLocations,
  services: businessServices,
  products: businessProducts,
  aliases: brandAliases,
  identifiers: businessIdentifiers,
} as const;

async function insertCollections(
  tx: Database,
  scope: { workspaceId: string; businessId: string },
  collections: BusinessCollections,
) {
  for (const key of Object.keys(COLLECTION_TABLES) as (keyof BusinessCollections)[]) {
    const items = collections[key];
    if (!items?.length) continue;
    const table = COLLECTION_TABLES[key] as PgTable;
    await tx
      .insert(table)
      .values(items.map((item) => ({ ...item, ...scope, source: "user" as const })));
  }
}

export async function createBusiness(
  tx: Database,
  workspaceId: string,
  fields: BusinessFields,
  collections: BusinessCollections,
) {
  const [row] = await tx
    .insert(businesses)
    .values({ ...fields, workspaceId, createdBy: sql`app.current_user_id()` })
    .returning({ id: businesses.id });
  if (!row) throw new Error("business insert returned no row");
  await insertCollections(tx, { workspaceId, businessId: row.id }, collections);
  await snapshotBusinessProfile(tx, row.id);
  return row.id;
}

export function listBusinesses(tx: Database, workspaceId: string) {
  return tx
    .select({
      id: businesses.id,
      name: businesses.name,
      website: businesses.website,
      industry: businesses.industry,
      country: businesses.country,
      profileStatus: businesses.profileStatus,
      updatedAt: businesses.updatedAt,
    })
    .from(businesses)
    .where(and(eq(businesses.workspaceId, workspaceId), isNull(businesses.deletedAt)))
    .orderBy(businesses.name);
}

export async function getBusinessProfile(tx: Database, workspaceId: string, businessId: string) {
  const [business] = await tx
    .select()
    .from(businesses)
    .where(
      and(
        eq(businesses.id, businessId),
        eq(businesses.workspaceId, workspaceId),
        isNull(businesses.deletedAt),
      ),
    );
  if (!business) return null;
  const [locations, services, products, aliases, identifiers] = await Promise.all([
    tx.select().from(businessLocations).where(eq(businessLocations.businessId, businessId)),
    tx.select().from(businessServices).where(eq(businessServices.businessId, businessId)),
    tx.select().from(businessProducts).where(eq(businessProducts.businessId, businessId)),
    tx.select().from(brandAliases).where(eq(brandAliases.businessId, businessId)),
    tx.select().from(businessIdentifiers).where(eq(businessIdentifiers.businessId, businessId)),
  ]);
  return { ...business, locations, services, products, aliases, identifiers };
}

export type BusinessProfile = NonNullable<Awaited<ReturnType<typeof getBusinessProfile>>>;

/** Updates fields and replaces any provided collections (user-sourced rows only). */
export async function updateBusiness(
  tx: Database,
  workspaceId: string,
  businessId: string,
  fields: Partial<BusinessFields>,
  collections: BusinessCollections,
) {
  const scope = and(
    eq(businesses.id, businessId),
    eq(businesses.workspaceId, workspaceId),
    isNull(businesses.deletedAt),
  );
  const hasFields = Object.keys(fields).length > 0;
  const [row] = hasFields
    ? await tx.update(businesses).set(fields).where(scope).returning({ id: businesses.id })
    : await tx.select({ id: businesses.id }).from(businesses).where(scope);
  if (!row) return false;

  for (const key of Object.keys(COLLECTION_TABLES) as (keyof BusinessCollections)[]) {
    if (collections[key] === undefined) continue;
    const table = COLLECTION_TABLES[key];
    await tx.delete(table).where(and(eq(table.businessId, businessId), eq(table.source, "user")));
  }
  await insertCollections(tx, { workspaceId, businessId }, collections);
  if (!hasFields) {
    // Still bump updated_at so lists reflect collection edits.
    await tx
      .update(businesses)
      .set({ name: sql`${businesses.name}` })
      .where(scope);
  }
  await snapshotBusinessProfile(tx, businessId);
  return true;
}

/** Soft delete via app.soft_delete_business (see migration 0007 for why). */
export async function softDeleteBusiness(tx: Database, workspaceId: string, businessId: string) {
  const [row] = await queryRows<{ deleted: boolean }>(
    tx,
    sql`select app.soft_delete_business(${workspaceId}, ${businessId}) as deleted`,
  );
  return row?.deleted === true;
}

/** Appends an immutable snapshot of the current profile (version = previous + 1). */
export async function snapshotBusinessProfile(tx: Database, businessId: string) {
  const profile = await tx
    .select({ workspaceId: businesses.workspaceId })
    .from(businesses)
    .where(eq(businesses.id, businessId));
  const workspaceId = profile[0]?.workspaceId;
  if (!workspaceId) throw new Error("snapshot: business not visible");
  const full = await getBusinessProfile(tx, workspaceId, businessId);
  const [{ current } = { current: 0 }] = await tx
    .select({ current: max(businessProfiles.profileVersion) })
    .from(businessProfiles)
    .where(eq(businessProfiles.businessId, businessId));
  const version = (current ?? 0) + 1;
  await tx.insert(businessProfiles).values({
    workspaceId,
    businessId,
    profileVersion: version,
    structuredData: JSON.parse(JSON.stringify(full)) as Record<string, unknown>,
    source: "user",
    changedBy: sql`app.current_user_id()`,
  });
  return version;
}

export function listProfileVersions(tx: Database, businessId: string) {
  return tx
    .select({
      version: businessProfiles.profileVersion,
      source: businessProfiles.source,
      changedBy: businessProfiles.changedBy,
      createdAt: businessProfiles.createdAt,
    })
    .from(businessProfiles)
    .where(eq(businessProfiles.businessId, businessId))
    .orderBy(desc(businessProfiles.profileVersion));
}
