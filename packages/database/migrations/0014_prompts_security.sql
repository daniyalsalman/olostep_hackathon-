-- Security for prompts. Read: any workspace member. Write: analysts and above (prompts:manage).
-- Users add `manual` prompts only; generated prompts come from the worker as drafts.

REVOKE ALL ON public.prompts FROM anon, authenticated;--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON public.prompts TO authenticated;--> statement-breakpoint
-- Provenance, version and approval stamps are never directly editable by users.
GRANT UPDATE (text, category, intent, cohort, language, country, location, service_name, priority, status)
  ON public.prompts TO authenticated;--> statement-breakpoint

CREATE TRIGGER prompts_set_updated_at BEFORE UPDATE ON public.prompts
  FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();--> statement-breakpoint

-- Text edits bump the version; approval is stamped with who and when.
CREATE FUNCTION app.prompts_lifecycle() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.text IS DISTINCT FROM OLD.text THEN
      NEW.prompt_version := OLD.prompt_version + 1;
    END IF;
    IF NEW.status = 'approved' AND OLD.status IS DISTINCT FROM 'approved' THEN
      NEW.approved_at := now();
      NEW.approved_by := app.current_user_id();
    END IF;
  ELSE
    NEW.prompt_version := 1;
    IF NEW.status = 'approved' THEN
      NEW.approved_at := now();
      NEW.approved_by := app.current_user_id();
    ELSE
      NEW.approved_at := NULL;
      NEW.approved_by := NULL;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION app.prompts_lifecycle() FROM PUBLIC;--> statement-breakpoint
CREATE TRIGGER prompts_lifecycle BEFORE INSERT OR UPDATE ON public.prompts
  FOR EACH ROW EXECUTE FUNCTION app.prompts_lifecycle();--> statement-breakpoint

CREATE POLICY prompts_select ON public.prompts FOR SELECT TO authenticated
  USING (app.has_workspace_role(workspace_id, 'viewer')
         AND EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = business_id AND b.deleted_at IS NULL));--> statement-breakpoint
CREATE POLICY prompts_insert ON public.prompts FOR INSERT TO authenticated
  WITH CHECK (app.has_workspace_role(workspace_id, 'analyst')
              AND generation_method = 'manual' AND generation_job_id IS NULL
              AND priority_factors IS NULL AND created_by = app.current_user_id()
              AND EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = business_id AND b.deleted_at IS NULL));--> statement-breakpoint
CREATE POLICY prompts_update ON public.prompts FOR UPDATE TO authenticated
  USING (app.has_workspace_role(workspace_id, 'analyst'))
  WITH CHECK (app.has_workspace_role(workspace_id, 'analyst'));--> statement-breakpoint
CREATE POLICY prompts_delete ON public.prompts FOR DELETE TO authenticated
  USING (app.has_workspace_role(workspace_id, 'analyst'));--> statement-breakpoint

CREATE OR REPLACE FUNCTION app.request_business_job(p_workspace_id uuid, p_business_id uuid, p_job_type text, p_correlation_id uuid)
RETURNS TABLE (job_id uuid, created boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  uid uuid := app.current_user_id();
  v_queue text;
  v_role public.workspace_role;
  v_action text;
  existing uuid;
  new_id uuid;
BEGIN
  CASE p_job_type
    WHEN 'business_research' THEN
      v_queue := 'business-research'; v_role := 'analyst'; v_action := 'business.research_requested';
    WHEN 'competitor_discovery' THEN
      v_queue := 'external-research'; v_role := 'admin'; v_action := 'competitors.discovery_requested';
    WHEN 'prompt_generation' THEN
      v_queue := 'prompt-intelligence'; v_role := 'analyst'; v_action := 'prompts.generation_requested';
    ELSE
      RAISE EXCEPTION 'unknown job type %', p_job_type USING ERRCODE = '22023';
  END CASE;
  IF uid IS NULL OR NOT app.has_workspace_role(p_workspace_id, v_role) THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;
  PERFORM 1 FROM public.businesses
  WHERE id = p_business_id AND workspace_id = p_workspace_id AND deleted_at IS NULL
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'business not found' USING ERRCODE = 'P0002';
  END IF;
  SELECT j.id INTO existing FROM public.jobs j
  WHERE j.business_id = p_business_id AND j.job_type = p_job_type
    AND j.status IN ('queued', 'delayed', 'running')
  ORDER BY j.created_at DESC LIMIT 1;
  IF existing IS NOT NULL THEN
    RETURN QUERY SELECT existing, false;
    RETURN;
  END IF;
  INSERT INTO public.jobs (workspace_id, business_id, job_type, queue_name, correlation_id, initiated_by)
  VALUES (p_workspace_id, p_business_id, p_job_type, v_queue, p_correlation_id, uid)
  RETURNING id INTO new_id;
  INSERT INTO public.audit_logs (workspace_id, actor_id, action, resource_type, resource_id, metadata)
  VALUES (p_workspace_id, uid, v_action, 'business', p_business_id, jsonb_build_object('job_id', new_id));
  RETURN QUERY SELECT new_id, true;
END;
$$;
