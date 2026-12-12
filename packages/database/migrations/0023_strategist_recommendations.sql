CREATE TYPE "public"."strategist_category" AS ENUM('content', 'citations', 'entity_consistency', 'reputation', 'technical', 'competitive_gap');--> statement-breakpoint
CREATE TYPE "public"."strategist_effort" AS ENUM('low', 'medium', 'high');--> statement-breakpoint
CREATE TYPE "public"."strategist_priority" AS ENUM('low', 'medium', 'high', 'critical');--> statement-breakpoint
CREATE TYPE "public"."strategist_status" AS ENUM('suggested', 'approved', 'in_progress', 'completed', 'dismissed');--> statement-breakpoint
CREATE TABLE "recommendation_evidence" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"business_id" uuid NOT NULL,
	"recommendation_id" uuid NOT NULL,
	"observation_id" uuid NOT NULL,
	"explanation" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "recommendation_evidence" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "recommendation_status_history" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"business_id" uuid NOT NULL,
	"recommendation_id" uuid NOT NULL,
	"previous_status" "strategist_status",
	"new_status" "strategist_status" NOT NULL,
	"changed_by" uuid,
	"changed_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "recommendation_status_history" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "recommendations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"business_id" uuid NOT NULL,
	"generation_job_id" uuid,
	"created_by" uuid,
	"dedup_key" text NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"observed_fact" text NOT NULL,
	"inference" text NOT NULL,
	"suggested_actions" jsonb NOT NULL,
	"uncertainty" text NOT NULL,
	"category" "strategist_category" NOT NULL,
	"priority" "strategist_priority" NOT NULL,
	"effort" "strategist_effort" NOT NULL,
	"confidence" real NOT NULL,
	"status" "strategist_status" DEFAULT 'suggested' NOT NULL,
	"agent_version" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "recommendations_id_workspace_business_key" UNIQUE("id","workspace_id","business_id"),
	CONSTRAINT "recommendations_confidence_range" CHECK ("recommendations"."confidence" between 0 and 1),
	CONSTRAINT "recommendations_title_length" CHECK (char_length("recommendations"."title") between 1 and 240),
	CONSTRAINT "recommendations_action_count" CHECK (jsonb_array_length("recommendations"."suggested_actions") between 1 and 8)
);
--> statement-breakpoint
ALTER TABLE "recommendations" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "recommendation_evidence" ADD CONSTRAINT "recommendation_evidence_recommendation_fk" FOREIGN KEY ("recommendation_id","workspace_id","business_id") REFERENCES "public"."recommendations"("id","workspace_id","business_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recommendation_evidence" ADD CONSTRAINT "recommendation_evidence_observation_fk" FOREIGN KEY ("observation_id","workspace_id","business_id") REFERENCES "public"."llm_observations"("id","workspace_id","business_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recommendation_status_history" ADD CONSTRAINT "recommendation_status_history_changed_by_users_id_fk" FOREIGN KEY ("changed_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recommendation_status_history" ADD CONSTRAINT "recommendation_status_history_recommendation_fk" FOREIGN KEY ("recommendation_id","workspace_id","business_id") REFERENCES "public"."recommendations"("id","workspace_id","business_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recommendations" ADD CONSTRAINT "recommendations_generation_job_id_jobs_id_fk" FOREIGN KEY ("generation_job_id") REFERENCES "public"."jobs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recommendations" ADD CONSTRAINT "recommendations_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recommendations" ADD CONSTRAINT "recommendations_business_fk" FOREIGN KEY ("business_id","workspace_id") REFERENCES "public"."businesses"("id","workspace_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "recommendation_evidence_unique" ON "recommendation_evidence" USING btree ("recommendation_id","observation_id");--> statement-breakpoint
CREATE INDEX "recommendation_evidence_recommendation_idx" ON "recommendation_evidence" USING btree ("recommendation_id");--> statement-breakpoint
CREATE INDEX "recommendation_status_history_recommendation_idx" ON "recommendation_status_history" USING btree ("recommendation_id","changed_at");--> statement-breakpoint
CREATE UNIQUE INDEX "recommendations_business_dedup_key" ON "recommendations" USING btree ("business_id","dedup_key");--> statement-breakpoint
CREATE INDEX "recommendations_business_created_idx" ON "recommendations" USING btree ("business_id","created_at" DESC NULLS LAST);--> statement-breakpoint
REVOKE ALL ON public.recommendations, public.recommendation_evidence,
  public.recommendation_status_history FROM anon, authenticated;
--> statement-breakpoint
GRANT SELECT ON public.recommendations, public.recommendation_evidence,
  public.recommendation_status_history TO authenticated;
--> statement-breakpoint
GRANT UPDATE (status) ON public.recommendations TO authenticated;
--> statement-breakpoint

CREATE POLICY recommendations_select ON public.recommendations FOR SELECT TO authenticated
  USING (app.has_workspace_role(workspace_id, 'viewer')
         AND EXISTS (SELECT 1 FROM public.businesses b
                     WHERE b.id = public.recommendations.business_id
                       AND b.workspace_id = public.recommendations.workspace_id
                       AND b.deleted_at IS NULL));
--> statement-breakpoint
CREATE POLICY recommendations_update ON public.recommendations FOR UPDATE TO authenticated
  USING (app.has_workspace_role(workspace_id, 'analyst'))
  WITH CHECK (app.has_workspace_role(workspace_id, 'analyst'));
--> statement-breakpoint
CREATE POLICY recommendation_evidence_select ON public.recommendation_evidence FOR SELECT TO authenticated
  USING (app.has_workspace_role(workspace_id, 'viewer'));
--> statement-breakpoint
CREATE POLICY recommendation_status_history_select ON public.recommendation_status_history FOR SELECT TO authenticated
  USING (app.has_workspace_role(workspace_id, 'viewer'));
--> statement-breakpoint

CREATE FUNCTION app.recommendation_evidence_validate() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM public.llm_observations o
    JOIN public.prompts p
      ON p.id = o.prompt_id AND p.workspace_id = o.workspace_id AND p.business_id = o.business_id
    WHERE o.id = NEW.observation_id
      AND o.workspace_id = NEW.workspace_id
      AND o.business_id = NEW.business_id
      AND o.status = 'success'
      AND o.prompt_version = p.prompt_version
      AND p.status = 'approved'
      AND p.cohort = 'non_branded'
  ) THEN
    RAISE EXCEPTION 'recommendation evidence must reference a current successful non-branded observation'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION app.recommendation_evidence_validate() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER recommendation_evidence_validate BEFORE INSERT ON public.recommendation_evidence
  FOR EACH ROW EXECUTE FUNCTION app.recommendation_evidence_validate();
--> statement-breakpoint

CREATE FUNCTION app.recommendations_lifecycle() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  actor uuid := app.current_user_id();
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.status <> 'suggested' THEN
      RAISE EXCEPTION 'new recommendations must start as suggested' USING ERRCODE = '22023';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF actor IS NULL OR NOT app.has_workspace_role(OLD.workspace_id, 'analyst') THEN
      RAISE EXCEPTION 'not allowed to change recommendation status' USING ERRCODE = '42501';
    END IF;
    IF NOT (
      (OLD.status = 'suggested' AND NEW.status IN ('approved', 'dismissed')) OR
      (OLD.status = 'approved' AND NEW.status IN ('in_progress', 'dismissed')) OR
      (OLD.status = 'in_progress' AND NEW.status IN ('completed', 'dismissed'))
    ) THEN
      RAISE EXCEPTION 'invalid recommendation status transition' USING ERRCODE = '22023';
    END IF;
    NEW.updated_at := now();
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION app.recommendations_lifecycle() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER recommendations_lifecycle BEFORE INSERT OR UPDATE ON public.recommendations
  FOR EACH ROW EXECUTE FUNCTION app.recommendations_lifecycle();
--> statement-breakpoint

CREATE FUNCTION app.recommendations_record_status() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.recommendation_status_history
      (workspace_id, business_id, recommendation_id, previous_status, new_status, changed_by)
    VALUES (NEW.workspace_id, NEW.business_id, NEW.id, NULL, NEW.status, NEW.created_by);
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO public.recommendation_status_history
      (workspace_id, business_id, recommendation_id, previous_status, new_status, changed_by)
    VALUES (NEW.workspace_id, NEW.business_id, NEW.id, OLD.status, NEW.status, app.current_user_id());
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION app.recommendations_record_status() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER recommendations_record_status AFTER INSERT OR UPDATE ON public.recommendations
  FOR EACH ROW EXECUTE FUNCTION app.recommendations_record_status();
--> statement-breakpoint

CREATE FUNCTION app.request_strategist_generation(
  p_workspace_id uuid,
  p_business_id uuid,
  p_request_key uuid,
  p_correlation_id uuid
) RETURNS TABLE (job_id uuid, created boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  uid uuid := app.current_user_id();
  existing uuid;
  new_id uuid;
  request_key text;
BEGIN
  IF uid IS NULL OR p_request_key IS NULL OR p_correlation_id IS NULL
     OR NOT app.has_workspace_role(p_workspace_id, 'analyst') THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;
  PERFORM 1 FROM public.businesses
  WHERE id = p_business_id AND workspace_id = p_workspace_id AND deleted_at IS NULL
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'business not found' USING ERRCODE = 'P0002';
  END IF;

  request_key := md5(p_request_key::text || p_business_id::text);
  SELECT id INTO existing FROM public.jobs
  WHERE workspace_id = p_workspace_id AND idempotency_key = request_key;
  IF existing IS NOT NULL THEN
    RETURN QUERY SELECT existing, false;
    RETURN;
  END IF;

  INSERT INTO public.jobs
    (workspace_id, business_id, job_type, queue_name, idempotency_key,
     correlation_id, initiated_by, input_metadata)
  VALUES
    (p_workspace_id, p_business_id, 'strategist_generation', 'agent-analysis', request_key,
     p_correlation_id, uid, '{}'::jsonb)
  RETURNING id INTO new_id;
  INSERT INTO public.audit_logs (workspace_id, actor_id, action, resource_type, resource_id, metadata)
  VALUES (p_workspace_id, uid, 'strategist.generation_requested', 'business', p_business_id,
          jsonb_build_object('job_id', new_id));
  RETURN QUERY SELECT new_id, true;
END;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION app.request_strategist_generation(uuid, uuid, uuid, uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.request_strategist_generation(uuid, uuid, uuid, uuid) TO authenticated;
