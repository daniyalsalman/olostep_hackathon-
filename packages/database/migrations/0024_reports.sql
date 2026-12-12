CREATE TYPE "public"."report_status" AS ENUM('generating', 'ready', 'failed');--> statement-breakpoint
CREATE TYPE "public"."report_type" AS ENUM('visibility_audit', 'weekly_summary', 'monthly_competitive', 'platform_comparison', 'prompt_performance', 'citation_analysis', 'action_plan');--> statement-breakpoint
CREATE TABLE "reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"business_id" uuid NOT NULL,
	"report_type" "report_type" NOT NULL,
	"status" "report_status" DEFAULT 'generating' NOT NULL,
	"title" text NOT NULL,
	"period_start" timestamp with time zone NOT NULL,
	"period_end" timestamp with time zone NOT NULL,
	"snapshot" jsonb,
	"report_version" text,
	"error" jsonb,
	"job_id" uuid,
	"created_by" uuid,
	"generated_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reports_id_workspace_key" UNIQUE("id","workspace_id"),
	CONSTRAINT "reports_period_check" CHECK ("reports"."period_start" < "reports"."period_end"),
	CONSTRAINT "reports_ready_check" CHECK (("reports"."status" = 'ready') = ("reports"."snapshot" is not null))
);
--> statement-breakpoint
ALTER TABLE "reports" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_job_id_jobs_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."jobs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_business_fk" FOREIGN KEY ("business_id","workspace_id") REFERENCES "public"."businesses"("id","workspace_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "reports_business_created_idx" ON "reports" USING btree ("business_id","created_at" DESC NULLS LAST);