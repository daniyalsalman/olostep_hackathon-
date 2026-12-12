CREATE TYPE "public"."citation_source_type" AS ENUM('business', 'competitor', 'third_party');--> statement-breakpoint
CREATE TYPE "public"."entity_match_level" AS ENUM('exact', 'verified_alias', 'strong_contextual', 'weak_contextual', 'ambiguous', 'not_matched');--> statement-breakpoint
CREATE TYPE "public"."entity_type" AS ENUM('target', 'competitor');--> statement-breakpoint
CREATE TYPE "public"."recommendation_status" AS ENUM('recommended', 'shortlisted', 'neutral_mention', 'negative_mention', 'ambiguous', 'not_mentioned');--> statement-breakpoint
CREATE TYPE "public"."sentiment" AS ENUM('positive', 'neutral', 'negative', 'mixed', 'unknown');--> statement-breakpoint
CREATE TABLE "observation_citations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"business_id" uuid NOT NULL,
	"observation_id" uuid NOT NULL,
	"url" text NOT NULL,
	"normalized_url" text NOT NULL,
	"domain" text NOT NULL,
	"title" text,
	"source_type" "citation_source_type" NOT NULL,
	"competitor_id" uuid,
	"position" smallint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "observation_citations" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "observation_entities" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"business_id" uuid NOT NULL,
	"observation_id" uuid NOT NULL,
	"entity_type" "entity_type" NOT NULL,
	"competitor_id" uuid,
	"entity_name" text NOT NULL,
	"match_level" "entity_match_level" NOT NULL,
	"mentioned" boolean NOT NULL,
	"mention_count" integer DEFAULT 0 NOT NULL,
	"recommendation_status" "recommendation_status" NOT NULL,
	"sentiment" "sentiment" NOT NULL,
	"list_position" smallint,
	"excerpt" text,
	"reason" text NOT NULL,
	"confidence" real NOT NULL,
	"extraction_method" text NOT NULL,
	"classifier_version" text NOT NULL,
	"corrected_by" uuid,
	"corrected_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "observation_entities_confidence_check" CHECK ("observation_entities"."confidence" between 0 and 1),
	CONSTRAINT "observation_entities_competitor_check" CHECK (("observation_entities"."entity_type" = 'competitor') = ("observation_entities"."competitor_id" is not null))
);
--> statement-breakpoint
ALTER TABLE "observation_entities" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "llm_observations" ADD COLUMN "classified_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "llm_observations" ADD COLUMN "classifier_version" text;--> statement-breakpoint
ALTER TABLE "observation_citations" ADD CONSTRAINT "observation_citations_competitor_id_competitors_id_fk" FOREIGN KEY ("competitor_id") REFERENCES "public"."competitors"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "observation_citations" ADD CONSTRAINT "observation_citations_observation_fk" FOREIGN KEY ("observation_id","workspace_id") REFERENCES "public"."llm_observations"("id","workspace_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "observation_entities" ADD CONSTRAINT "observation_entities_competitor_id_competitors_id_fk" FOREIGN KEY ("competitor_id") REFERENCES "public"."competitors"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "observation_entities" ADD CONSTRAINT "observation_entities_corrected_by_users_id_fk" FOREIGN KEY ("corrected_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "observation_entities" ADD CONSTRAINT "observation_entities_observation_fk" FOREIGN KEY ("observation_id","workspace_id") REFERENCES "public"."llm_observations"("id","workspace_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "observation_citations_url_key" ON "observation_citations" USING btree ("observation_id","normalized_url");--> statement-breakpoint
CREATE INDEX "observation_citations_business_domain_idx" ON "observation_citations" USING btree ("business_id","domain");--> statement-breakpoint
CREATE UNIQUE INDEX "observation_entities_entity_key" ON "observation_entities" USING btree ("observation_id","entity_type",coalesce("competitor_id", '00000000-0000-0000-0000-000000000000'::uuid));--> statement-breakpoint
CREATE INDEX "observation_entities_business_idx" ON "observation_entities" USING btree ("business_id","entity_type");