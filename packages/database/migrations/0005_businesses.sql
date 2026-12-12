CREATE TYPE "public"."alias_type" AS ENUM('official', 'short', 'former', 'spelling_variant', 'abbreviation', 'product_brand', 'sub_brand');--> statement-breakpoint
CREATE TYPE "public"."business_model" AS ENUM('b2b', 'b2c', 'both');--> statement-breakpoint
CREATE TYPE "public"."data_source" AS ENUM('user', 'inferred');--> statement-breakpoint
CREATE TYPE "public"."identifier_type" AS ENUM('domain', 'social', 'directory', 'google_business', 'other');--> statement-breakpoint
CREATE TYPE "public"."operating_scope" AS ENUM('local', 'regional', 'national', 'international');--> statement-breakpoint
CREATE TYPE "public"."profile_status" AS ENUM('draft', 'active', 'archived');--> statement-breakpoint
CREATE TABLE "brand_aliases" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"business_id" uuid NOT NULL,
	"source" "data_source" DEFAULT 'user' NOT NULL,
	"confidence" real,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"alias" text NOT NULL,
	"alias_type" "alias_type" NOT NULL,
	"verified" boolean DEFAULT false NOT NULL,
	CONSTRAINT "brand_aliases_confidence_range" CHECK ("brand_aliases"."confidence" is null or "brand_aliases"."confidence" between 0 and 1)
);
--> statement-breakpoint
ALTER TABLE "brand_aliases" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "business_identifiers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"business_id" uuid NOT NULL,
	"source" "data_source" DEFAULT 'user' NOT NULL,
	"confidence" real,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"identifier_type" "identifier_type" NOT NULL,
	"identifier_value" text NOT NULL,
	"verified" boolean DEFAULT false NOT NULL,
	CONSTRAINT "business_identifiers_confidence_range" CHECK ("business_identifiers"."confidence" is null or "business_identifiers"."confidence" between 0 and 1)
);
--> statement-breakpoint
ALTER TABLE "business_identifiers" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "business_locations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"business_id" uuid NOT NULL,
	"source" "data_source" DEFAULT 'user' NOT NULL,
	"confidence" real,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"label" text,
	"address" text,
	"city" text,
	"region" text,
	"postal_code" text,
	"country" text,
	"latitude" double precision,
	"longitude" double precision,
	"is_primary" boolean DEFAULT false NOT NULL,
	CONSTRAINT "business_locations_confidence_range" CHECK ("business_locations"."confidence" is null or "business_locations"."confidence" between 0 and 1)
);
--> statement-breakpoint
ALTER TABLE "business_locations" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "business_products" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"business_id" uuid NOT NULL,
	"source" "data_source" DEFAULT 'user' NOT NULL,
	"confidence" real,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"category" text,
	"price_range" text,
	CONSTRAINT "business_products_confidence_range" CHECK ("business_products"."confidence" is null or "business_products"."confidence" between 0 and 1)
);
--> statement-breakpoint
ALTER TABLE "business_products" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "business_profiles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"business_id" uuid NOT NULL,
	"profile_version" integer NOT NULL,
	"structured_data" jsonb NOT NULL,
	"source" "data_source" DEFAULT 'user' NOT NULL,
	"changed_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "business_profiles" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "business_services" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"business_id" uuid NOT NULL,
	"source" "data_source" DEFAULT 'user' NOT NULL,
	"confidence" real,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"category" text,
	"price_range" text,
	CONSTRAINT "business_services_confidence_range" CHECK ("business_services"."confidence" is null or "business_services"."confidence" between 0 and 1)
);
--> statement-breakpoint
ALTER TABLE "business_services" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "businesses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"name" text NOT NULL,
	"legal_name" text,
	"website" text,
	"description" text,
	"industry" text,
	"category" text,
	"business_type" text,
	"business_model" "business_model",
	"operating_scope" "operating_scope",
	"year_established" smallint,
	"country" text,
	"default_language" text DEFAULT 'en' NOT NULL,
	"languages" text[] DEFAULT '{}'::text[] NOT NULL,
	"service_areas" text[] DEFAULT '{}'::text[] NOT NULL,
	"audience" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"profile_status" "profile_status" DEFAULT 'draft' NOT NULL,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "businesses_id_workspace_key" UNIQUE("id","workspace_id"),
	CONSTRAINT "businesses_name_length" CHECK (char_length("businesses"."name") between 1 and 200),
	CONSTRAINT "businesses_country_format" CHECK ("businesses"."country" is null or "businesses"."country" ~ '^[A-Z]{2}$'),
	CONSTRAINT "businesses_year_range" CHECK ("businesses"."year_established" is null or "businesses"."year_established" between 1000 and 2100)
);
--> statement-breakpoint
ALTER TABLE "businesses" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "brand_aliases" ADD CONSTRAINT "brand_aliases_business_fk" FOREIGN KEY ("business_id","workspace_id") REFERENCES "public"."businesses"("id","workspace_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "business_identifiers" ADD CONSTRAINT "business_identifiers_business_fk" FOREIGN KEY ("business_id","workspace_id") REFERENCES "public"."businesses"("id","workspace_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "business_locations" ADD CONSTRAINT "business_locations_business_fk" FOREIGN KEY ("business_id","workspace_id") REFERENCES "public"."businesses"("id","workspace_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "business_products" ADD CONSTRAINT "business_products_business_fk" FOREIGN KEY ("business_id","workspace_id") REFERENCES "public"."businesses"("id","workspace_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "business_profiles" ADD CONSTRAINT "business_profiles_changed_by_users_id_fk" FOREIGN KEY ("changed_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "business_profiles" ADD CONSTRAINT "business_profiles_business_fk" FOREIGN KEY ("business_id","workspace_id") REFERENCES "public"."businesses"("id","workspace_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "business_services" ADD CONSTRAINT "business_services_business_fk" FOREIGN KEY ("business_id","workspace_id") REFERENCES "public"."businesses"("id","workspace_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "businesses" ADD CONSTRAINT "businesses_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "businesses" ADD CONSTRAINT "businesses_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "brand_aliases_business_idx" ON "brand_aliases" USING btree ("business_id");--> statement-breakpoint
CREATE UNIQUE INDEX "brand_aliases_business_alias_key" ON "brand_aliases" USING btree ("business_id",lower("alias"));--> statement-breakpoint
CREATE INDEX "business_identifiers_business_idx" ON "business_identifiers" USING btree ("business_id");--> statement-breakpoint
CREATE UNIQUE INDEX "business_identifiers_business_value_key" ON "business_identifiers" USING btree ("business_id","identifier_type",lower("identifier_value"));--> statement-breakpoint
CREATE INDEX "business_locations_business_idx" ON "business_locations" USING btree ("business_id");--> statement-breakpoint
CREATE UNIQUE INDEX "business_locations_one_primary" ON "business_locations" USING btree ("business_id") WHERE "business_locations"."is_primary";--> statement-breakpoint
CREATE INDEX "business_products_business_idx" ON "business_products" USING btree ("business_id");--> statement-breakpoint
CREATE UNIQUE INDEX "business_profiles_version_key" ON "business_profiles" USING btree ("business_id","profile_version");--> statement-breakpoint
CREATE INDEX "business_services_business_idx" ON "business_services" USING btree ("business_id");--> statement-breakpoint
CREATE INDEX "businesses_workspace_idx" ON "businesses" USING btree ("workspace_id","created_at" DESC NULLS LAST);