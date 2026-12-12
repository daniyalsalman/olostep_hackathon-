-- Security for competitors. Read: any workspace member. Write: admins and owners
-- (permission competitors:manage). Observations are evidence written by the worker only.

REVOKE ALL ON public.competitors, public.competitor_observations FROM anon, authenticated;--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON public.competitors TO authenticated;--> statement-breakpoint
-- Provenance (source, confidence, discovering job, creator) is never editable by users.
GRANT UPDATE (name, website, domain, aliases, description, relationship_type, status)
  ON public.competitors TO authenticated;--> statement-breakpoint
GRANT SELECT ON public.competitor_observations TO authenticated;--> statement-breakpoint

CREATE TRIGGER competitors_set_updated_at BEFORE UPDATE ON public.competitors
  FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();--> statement-breakpoint

CREATE POLICY competitors_select ON public.competitors FOR SELECT TO authenticated
  USING (app.has_workspace_role(workspace_id, 'viewer')
         AND EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = business_id AND b.deleted_at IS NULL));--> statement-breakpoint
-- Users may only add competitors as themselves, as user-sourced rows.
CREATE POLICY competitors_insert ON public.competitors FOR INSERT TO authenticated
  WITH CHECK (app.has_workspace_role(workspace_id, 'admin')
              AND source = 'user' AND confidence IS NULL AND discovered_by_job_id IS NULL
              AND created_by = app.current_user_id()
              AND EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = business_id AND b.deleted_at IS NULL));--> statement-breakpoint
CREATE POLICY competitors_update ON public.competitors FOR UPDATE TO authenticated
  USING (app.has_workspace_role(workspace_id, 'admin'))
  WITH CHECK (app.has_workspace_role(workspace_id, 'admin'));--> statement-breakpoint
CREATE POLICY competitors_delete ON public.competitors FOR DELETE TO authenticated
  USING (app.has_workspace_role(workspace_id, 'admin'));--> statement-breakpoint

CREATE POLICY competitor_observations_select ON public.competitor_observations FOR SELECT TO authenticated
  USING (app.has_workspace_role(workspace_id, 'viewer'));--> statement-breakpoint

-- Generic, role-checked job request for business-scoped work. Members cannot insert jobs
-- directly. Each job type maps to its queue and minimum role here, in one place; an in-flight
-- job of the same type for the same business is reused (idempotent).
CREATE FUNCTION app.request_business_job(p_workspace_id uuid, p_business_id uuid, p_job_type text, p_correlation_id uuid)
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
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION app.request_business_job(uuid, uuid, text, uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.request_business_job(uuid, uuid, text, uuid) TO authenticated;--> statement-breakpoint
DROP FUNCTION app.request_business_research(uuid, uuid, uuid);
