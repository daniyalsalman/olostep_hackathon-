CREATE TYPE "public"."prompt_category" AS ENUM('discovery', 'recommendation', 'comparison', 'pricing', 'location_discovery', 'problem_solving', 'brand_research', 'alternatives', 'product_discovery', 'service_discovery', 'reputation_trust', 'informational');--> statement-breakpoint
CREATE TYPE "public"."prompt_cohort" AS ENUM('branded', 'non_branded');--> statement-breakpoint
CREATE TYPE "public"."prompt_generation_method" AS ENUM('manual', 'template', 'llm');--> statement-breakpoint
CREATE TYPE "public"."prompt_status" AS ENUM('draft', 'approved', 'paused', 'rejected', 'archived');--> statement-breakpoint
CREATE TABLE "prompts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"business_id" uuid NOT NULL,
	"text" text NOT NULL,
	"normalized_text" text GENERATED ALWAYS AS (lower(regexp_replace(btrim("prompts"."text"), '\s+', ' ', 'g'))) STORED,
	"category" "prompt_category" NOT NULL,
	"intent" text,
	"cohort" "prompt_cohort" NOT NULL,
	"language" text DEFAULT 'en' NOT NULL,
	"country" text,
	"location" text,
	"service_name" text,
	"priority" smallint DEFAULT 50 NOT NULL,
	"priority_factors" jsonb,
	"status" "prompt_status" DEFAULT 'draft' NOT NULL,
	"generation_method" "prompt_generation_method" DEFAULT 'manual' NOT NULL,
	"generation_job_id" uuid,
	"prompt_version" integer DEFAULT 1 NOT NULL,
	"created_by" uuid,
	"approved_by" uuid,
	"approved_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "prompts_id_workspace_key" UNIQUE("id","workspace_id"),
	CONSTRAINT "prompts_text_length" CHECK (char_length("prompts"."text") between 3 and 500),
	CONSTRAINT "prompts_priority_range" CHECK ("prompts"."priority" between 0 and 100),
	CONSTRAINT "prompts_country_format" CHECK ("prompts"."country" is null or "prompts"."country" ~ '^[A-Z]{2}$')
);
--> statement-breakpoint
ALTER TABLE "prompts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "prompts" ADD CONSTRAINT "prompts_generation_job_id_jobs_id_fk" FOREIGN KEY ("generation_job_id") REFERENCES "public"."jobs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prompts" ADD CONSTRAINT "prompts_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prompts" ADD CONSTRAINT "prompts_approved_by_users_id_fk" FOREIGN KEY ("approved_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prompts" ADD CONSTRAINT "prompts_business_fk" FOREIGN KEY ("business_id","workspace_id") REFERENCES "public"."businesses"("id","workspace_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "prompts_business_text_key" ON "prompts" USING btree ("business_id","language","normalized_text");--> statement-breakpoint
CREATE INDEX "prompts_business_status_idx" ON "prompts" USING btree ("business_id","status","priority" DESC NULLS LAST);