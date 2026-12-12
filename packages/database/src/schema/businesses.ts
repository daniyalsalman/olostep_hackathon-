import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  boolean,
  check,
  doublePrecision,
  foreignKey,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  real,
  smallint,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { users, workspaces } from "./identity";

/** Where a value came from. Inferred values never silently overwrite user-provided ones. */
export const dataSource = pgEnum("data_source", ["user", "inferred"]);
export const businessModel = pgEnum("business_model", ["b2b", "b2c", "both"]);
export const operatingScope = pgEnum("operating_scope", [
  "local",
  "regional",
  "national",
  "international",
]);
export const profileStatus = pgEnum("profile_status", ["draft", "active", "archived"]);
export const aliasType = pgEnum("alias_type", [
  "official",
  "short",
  "former",
  "spelling_variant",
  "abbreviation",
  "product_brand",
  "sub_brand",
]);
export const identifierType = pgEnum("identifier_type", [
  "domain",
  "social",
  "directory",
  "google_business",
  "other",
]);

export interface BusinessAudience {
  targetCustomers?: string[];
  customerProblems?: string[];
  demographics?: string[];
  intentCategories?: string[];
}

const createdAt = timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();

export const businesses = pgTable(
  "businesses",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    legalName: text("legal_name"),
    website: text("website"),
    description: text("description"),
    industry: text("industry"),
    category: text("category"),
    businessType: text("business_type"),
    businessModel: businessModel("business_model"),
    operatingScope: operatingScope("operating_scope"),
    yearEstablished: smallint("year_established"),
    country: text("country"),
    defaultLanguage: text("default_language").notNull().default("en"),
    languages: text("languages")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    serviceAreas: text("service_areas")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    audience: jsonb("audience").$type<BusinessAudience>().notNull().default({}),
    profileStatus: profileStatus("profile_status").notNull().default("draft"),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt,
    updatedAt,
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (t) => [
    // Target for composite FKs that keep child rows in their business's workspace.
    unique("businesses_id_workspace_key").on(t.id, t.workspaceId),
    index("businesses_workspace_idx").on(t.workspaceId, t.createdAt.desc()),
    check("businesses_name_length", sql`char_length(${t.name}) between 1 and 200`),
    check("businesses_country_format", sql`${t.country} is null or ${t.country} ~ '^[A-Z]{2}$'`),
    check(
      "businesses_year_range",
      sql`${t.yearEstablished} is null or ${t.yearEstablished} between 1000 and 2100`,
    ),
  ],
).enableRLS();

/** Columns every business child table shares. */
function childColumns() {
  return {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id").notNull(),
    businessId: uuid("business_id").notNull(),
    source: dataSource("source").notNull().default("user"),
    /** 0–1 for inferred values; null for user-provided ones. */
    confidence: real("confidence"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  };
}

interface ChildColumnRefs {
  businessId: AnyPgColumn;
  workspaceId: AnyPgColumn;
  confidence: AnyPgColumn;
}

function childConstraints(name: string, t: ChildColumnRefs) {
  return [
    foreignKey({
      name: `${name}_business_fk`,
      columns: [t.businessId, t.workspaceId],
      foreignColumns: [businesses.id, businesses.workspaceId],
    }).onDelete("cascade"),
    index(`${name}_business_idx`).on(t.businessId),
    check(
      `${name}_confidence_range`,
      sql`${t.confidence} is null or ${t.confidence} between 0 and 1`,
    ),
  ];
}

export const businessLocations = pgTable(
  "business_locations",
  {
    ...childColumns(),
    label: text("label"),
    address: text("address"),
    city: text("city"),
    region: text("region"),
    postalCode: text("postal_code"),
    country: text("country"),
    latitude: doublePrecision("latitude"),
    longitude: doublePrecision("longitude"),
    isPrimary: boolean("is_primary").notNull().default(false),
  },
  (t) => [
    ...childConstraints("business_locations", t),
    uniqueIndex("business_locations_one_primary")
      .on(t.businessId)
      .where(sql`${t.isPrimary}`),
  ],
).enableRLS();

export const businessServices = pgTable(
  "business_services",
  {
    ...childColumns(),
    name: text("name").notNull(),
    description: text("description"),
    category: text("category"),
    priceRange: text("price_range"),
  },
  (t) => childConstraints("business_services", t),
).enableRLS();

export const businessProducts = pgTable(
  "business_products",
  {
    ...childColumns(),
    name: text("name").notNull(),
    description: text("description"),
    category: text("category"),
    priceRange: text("price_range"),
  },
  (t) => childConstraints("business_products", t),
).enableRLS();

/** Names an AI answer may use for this business; the basis of entity detection (Module 10). */
export const brandAliases = pgTable(
  "brand_aliases",
  {
    ...childColumns(),
    alias: text("alias").notNull(),
    aliasType: aliasType("alias_type").notNull(),
    verified: boolean("verified").notNull().default(false),
  },
  (t) => [
    ...childConstraints("brand_aliases", t),
    uniqueIndex("brand_aliases_business_alias_key").on(t.businessId, sql`lower(${t.alias})`),
  ],
).enableRLS();

export const businessIdentifiers = pgTable(
  "business_identifiers",
  {
    ...childColumns(),
    identifierType: identifierType("identifier_type").notNull(),
    identifierValue: text("identifier_value").notNull(),
    verified: boolean("verified").notNull().default(false),
  },
  (t) => [
    ...childConstraints("business_identifiers", t),
    uniqueIndex("business_identifiers_business_value_key").on(
      t.businessId,
      t.identifierType,
      sql`lower(${t.identifierValue})`,
    ),
  ],
).enableRLS();

/** Immutable profile snapshots: one row per change, never updated or deleted by users. */
export const businessProfiles = pgTable(
  "business_profiles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id").notNull(),
    businessId: uuid("business_id").notNull(),
    profileVersion: integer("profile_version").notNull(),
    structuredData: jsonb("structured_data").$type<Record<string, unknown>>().notNull(),
    source: dataSource("source").notNull().default("user"),
    changedBy: uuid("changed_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    foreignKey({
      name: "business_profiles_business_fk",
      columns: [t.businessId, t.workspaceId],
      foreignColumns: [businesses.id, businesses.workspaceId],
    }).onDelete("cascade"),
    uniqueIndex("business_profiles_version_key").on(t.businessId, t.profileVersion),
  ],
).enableRLS();
