CREATE TYPE "public"."competitor_relationship" AS ENUM('direct', 'indirect', 'geographic', 'product', 'service', 'alternative');--> statement-breakpoint
CREATE TYPE "public"."competitor_status" AS ENUM('suggested', 'approved', 'rejected');--> statement-breakpoint
CREATE TABLE "competitor_observations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"competitor_id" uuid NOT NULL,
	"observation_type" text NOT NULL,
	"observation_data" jsonb NOT NULL,
	"job_id" uuid,
	"observed_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "competitor_observations" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "competitors" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"business_id" uuid NOT NULL,
	"name" text NOT NULL,
	"website" text,
	"domain" text,
	"aliases" text[] DEFAULT '{}'::text[] NOT NULL,
	"description" text,
	"relationship_type" "competitor_relationship" DEFAULT 'direct' NOT NULL,
	"status" "competitor_status" DEFAULT 'approved' NOT NULL,
	"source" "data_source" DEFAULT 'user' NOT NULL,
	"confidence" real,
	"discovered_by_job_id" uuid,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "competitors_id_workspace_key" UNIQUE("id","workspace_id"),
	CONSTRAINT "competitors_name_length" CHECK (char_length("competitors"."name") between 1 and 200),
	CONSTRAINT "competitors_confidence_range" CHECK ("competitors"."confidence" is null or "competitors"."confidence" between 0 and 1)
);
--> statement-breakpoint
ALTER TABLE "competitors" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "competitor_observations" ADD CONSTRAINT "competitor_observations_job_id_jobs_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."jobs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "competitor_observations" ADD CONSTRAINT "competitor_observations_competitor_fk" FOREIGN KEY ("competitor_id","workspace_id") REFERENCES "public"."competitors"("id","workspace_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "competitors" ADD CONSTRAINT "competitors_discovered_by_job_id_jobs_id_fk" FOREIGN KEY ("discovered_by_job_id") REFERENCES "public"."jobs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "competitors" ADD CONSTRAINT "competitors_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "competitors" ADD CONSTRAINT "competitors_business_fk" FOREIGN KEY ("business_id","workspace_id") REFERENCES "public"."businesses"("id","workspace_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "competitor_observations_competitor_idx" ON "competitor_observations" USING btree ("competitor_id","observed_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "competitors_business_idx" ON "competitors" USING btree ("business_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "competitors_business_name_key" ON "competitors" USING btree ("business_id",lower("name"));--> statement-breakpoint
CREATE UNIQUE INDEX "competitors_business_domain_key" ON "competitors" USING btree ("business_id","domain") WHERE "competitors"."domain" is not null;