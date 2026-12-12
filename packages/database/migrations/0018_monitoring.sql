CREATE TYPE "public"."monitoring_frequency" AS ENUM('manual', 'daily', 'weekly', 'monthly');--> statement-breakpoint
CREATE TYPE "public"."monitoring_run_status" AS ENUM('queued', 'preparing', 'running', 'partially_completed', 'processing_results', 'completed', 'failed', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."monitoring_trigger" AS ENUM('manual', 'scheduled');--> statement-breakpoint
CREATE TABLE "monitoring_configs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"business_id" uuid NOT NULL,
	"providers" text[] DEFAULT '{openai}'::text[] NOT NULL,
	"modes" text[] DEFAULT '{model_only}'::text[] NOT NULL,
	"repetition_count" smallint DEFAULT 1 NOT NULL,
	"max_prompts" smallint DEFAULT 25 NOT NULL,
	"frequency" "monitoring_frequency" DEFAULT 'manual' NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL,
	"geo_country" text,
	"geo_city" text,
	"next_run_at" timestamp with time zone,
	"updated_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "monitoring_configs_providers_check" CHECK (cardinality("monitoring_configs"."providers") between 1 and 3 and "monitoring_configs"."providers" <@ array['openai','anthropic','gemini']::text[]),
	CONSTRAINT "monitoring_configs_modes_check" CHECK (cardinality("monitoring_configs"."modes") between 1 and 2 and "monitoring_configs"."modes" <@ array['model_only','web_grounded']::text[]),
	CONSTRAINT "monitoring_configs_repetition_check" CHECK ("monitoring_configs"."repetition_count" between 1 and 5),
	CONSTRAINT "monitoring_configs_max_prompts_check" CHECK ("monitoring_configs"."max_prompts" between 1 and 100),
	CONSTRAINT "monitoring_configs_geo_country_check" CHECK ("monitoring_configs"."geo_country" is null or "monitoring_configs"."geo_country" ~ '^[A-Z]{2}$')
);
--> statement-breakpoint
ALTER TABLE "monitoring_configs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "monitoring_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"business_id" uuid NOT NULL,
	"status" "monitoring_run_status" DEFAULT 'queued' NOT NULL,
	"trigger" "monitoring_trigger" NOT NULL,
	"triggered_by" uuid,
	"sampling_slot" text NOT NULL,
	"config_snapshot" jsonb NOT NULL,
	"config_hash" text NOT NULL,
	"job_id" uuid,
	"retry_count" integer DEFAULT 0 NOT NULL,
	"total_tasks" integer NOT NULL,
	"succeeded_tasks" integer DEFAULT 0 NOT NULL,
	"failed_tasks" integer DEFAULT 0 NOT NULL,
	"error" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"started_at" timestamp with time zone,
	"completed_at" timestamp with time zone,
	CONSTRAINT "monitoring_runs_id_workspace_key" UNIQUE("id","workspace_id"),
	CONSTRAINT "monitoring_runs_total_check" CHECK ("monitoring_runs"."total_tasks" >= 0)
);
--> statement-breakpoint
ALTER TABLE "monitoring_runs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "llm_observations" ADD COLUMN "monitoring_run_id" uuid;--> statement-breakpoint
ALTER TABLE "llm_observations" ADD COLUMN "repetition" smallint DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "monitoring_configs" ADD CONSTRAINT "monitoring_configs_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "monitoring_configs" ADD CONSTRAINT "monitoring_configs_business_fk" FOREIGN KEY ("business_id","workspace_id") REFERENCES "public"."businesses"("id","workspace_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "monitoring_runs" ADD CONSTRAINT "monitoring_runs_triggered_by_users_id_fk" FOREIGN KEY ("triggered_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "monitoring_runs" ADD CONSTRAINT "monitoring_runs_job_id_jobs_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."jobs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "monitoring_runs" ADD CONSTRAINT "monitoring_runs_business_fk" FOREIGN KEY ("business_id","workspace_id") REFERENCES "public"."businesses"("id","workspace_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "monitoring_configs_business_key" ON "monitoring_configs" USING btree ("business_id");--> statement-breakpoint
CREATE INDEX "monitoring_configs_due_idx" ON "monitoring_configs" USING btree ("next_run_at") WHERE "monitoring_configs"."enabled" and "monitoring_configs"."frequency" <> 'manual';--> statement-breakpoint
CREATE UNIQUE INDEX "monitoring_runs_slot_key" ON "monitoring_runs" USING btree ("business_id","sampling_slot");--> statement-breakpoint
CREATE INDEX "monitoring_runs_business_created_idx" ON "monitoring_runs" USING btree ("business_id","created_at" DESC NULLS LAST);--> statement-breakpoint
ALTER TABLE "llm_observations" ADD CONSTRAINT "llm_observations_monitoring_run_id_monitoring_runs_id_fk" FOREIGN KEY ("monitoring_run_id") REFERENCES "public"."monitoring_runs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "llm_observations_run_idx" ON "llm_observations" USING btree ("monitoring_run_id") WHERE "llm_observations"."monitoring_run_id" is not null;