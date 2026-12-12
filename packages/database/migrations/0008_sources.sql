CREATE TABLE "crawled_pages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"business_id" uuid NOT NULL,
	"job_id" uuid,
	"url" text NOT NULL,
	"title" text,
	"http_status" integer,
	"markdown" text,
	"content_hash" text,
	"provider" text DEFAULT 'olostep' NOT NULL,
	"provider_resource_id" text,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "crawled_pages" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "discovered_urls" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"business_id" uuid NOT NULL,
	"url" text NOT NULL,
	"discovered_via" text NOT NULL,
	"job_id" uuid,
	"first_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "discovered_urls" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "jobs" ADD COLUMN "business_id" uuid;--> statement-breakpoint
ALTER TABLE "crawled_pages" ADD CONSTRAINT "crawled_pages_job_id_jobs_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."jobs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "crawled_pages" ADD CONSTRAINT "crawled_pages_business_fk" FOREIGN KEY ("business_id","workspace_id") REFERENCES "public"."businesses"("id","workspace_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "discovered_urls" ADD CONSTRAINT "discovered_urls_job_id_jobs_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."jobs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "discovered_urls" ADD CONSTRAINT "discovered_urls_business_fk" FOREIGN KEY ("business_id","workspace_id") REFERENCES "public"."businesses"("id","workspace_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "crawled_pages_business_fetched_idx" ON "crawled_pages" USING btree ("business_id","fetched_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "crawled_pages_hash_idx" ON "crawled_pages" USING btree ("business_id","content_hash") WHERE "crawled_pages"."content_hash" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "discovered_urls_business_url_key" ON "discovered_urls" USING btree ("business_id","url");--> statement-breakpoint
CREATE INDEX "jobs_business_created_idx" ON "jobs" USING btree ("business_id","created_at" DESC NULLS LAST) WHERE "jobs"."business_id" is not null;