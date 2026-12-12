CREATE TABLE "llm_observations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"business_id" uuid NOT NULL,
	"prompt_id" uuid NOT NULL,
	"prompt_version" integer NOT NULL,
	"job_id" uuid NOT NULL,
	"provider" text NOT NULL,
	"model" text NOT NULL,
	"mode" text NOT NULL,
	"status" text NOT NULL,
	"response_id" text,
	"answer_text" text DEFAULT '' NOT NULL,
	"citations" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"usage" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"provider_metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"error" jsonb,
	"search_used" boolean DEFAULT false NOT NULL,
	"grounding_used" boolean DEFAULT false NOT NULL,
	"latency_ms" integer NOT NULL,
	"idempotency_key" text NOT NULL,
	"observed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "llm_observations_id_workspace_key" UNIQUE("id","workspace_id"),
	CONSTRAINT "llm_observations_provider_check" CHECK ("llm_observations"."provider" in ('openai', 'anthropic', 'gemini')),
	CONSTRAINT "llm_observations_mode_check" CHECK ("llm_observations"."mode" in ('model_only', 'web_grounded')),
	CONSTRAINT "llm_observations_status_check" CHECK ("llm_observations"."status" in ('success', 'partial', 'failed')),
	CONSTRAINT "llm_observations_latency_check" CHECK ("llm_observations"."latency_ms" >= 0)
);
--> statement-breakpoint
ALTER TABLE "llm_observations" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "llm_observations" ADD CONSTRAINT "llm_observations_business_fk" FOREIGN KEY ("business_id","workspace_id") REFERENCES "public"."businesses"("id","workspace_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "llm_observations" ADD CONSTRAINT "llm_observations_prompt_fk" FOREIGN KEY ("prompt_id","workspace_id") REFERENCES "public"."prompts"("id","workspace_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "llm_observations_idempotency_key" ON "llm_observations" USING btree ("idempotency_key");--> statement-breakpoint
CREATE INDEX "llm_observations_business_observed_idx" ON "llm_observations" USING btree ("business_id","observed_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "llm_observations_prompt_observed_idx" ON "llm_observations" USING btree ("prompt_id","observed_at" DESC NULLS LAST);