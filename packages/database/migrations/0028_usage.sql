CREATE TABLE "usage_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"business_id" uuid,
	"job_id" uuid,
	"provider" text NOT NULL,
	"operation" text NOT NULL,
	"unit" text DEFAULT 'request' NOT NULL,
	"quantity" double precision DEFAULT 1 NOT NULL,
	"input_tokens" integer,
	"output_tokens" integer,
	"estimated_cost_usd" double precision NOT NULL,
	"actual_cost_usd" double precision,
	"request_ref" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "usage_events_costs_check" CHECK ("usage_events"."estimated_cost_usd" >= 0 and coalesce("usage_events"."actual_cost_usd", 0) >= 0)
);
--> statement-breakpoint
ALTER TABLE "usage_events" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "workspace_limits" (
	"workspace_id" uuid PRIMARY KEY NOT NULL,
	"monthly_budget_usd" double precision,
	"max_requests_per_run" integer,
	"alert_threshold" real DEFAULT 0.8 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "workspace_limits_budget_check" CHECK ("workspace_limits"."monthly_budget_usd" is null or "workspace_limits"."monthly_budget_usd" >= 0),
	CONSTRAINT "workspace_limits_requests_check" CHECK ("workspace_limits"."max_requests_per_run" is null or "workspace_limits"."max_requests_per_run" >= 1),
	CONSTRAINT "workspace_limits_threshold_check" CHECK ("workspace_limits"."alert_threshold" between 0.1 and 1)
);
--> statement-breakpoint
ALTER TABLE "workspace_limits" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "usage_events" ADD CONSTRAINT "usage_events_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "usage_events" ADD CONSTRAINT "usage_events_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "usage_events" ADD CONSTRAINT "usage_events_job_id_jobs_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."jobs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workspace_limits" ADD CONSTRAINT "workspace_limits_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "usage_events_request_ref_key" ON "usage_events" USING btree ("provider","request_ref") WHERE "usage_events"."request_ref" is not null;--> statement-breakpoint
CREATE INDEX "usage_events_workspace_created_idx" ON "usage_events" USING btree ("workspace_id","created_at" DESC NULLS LAST);