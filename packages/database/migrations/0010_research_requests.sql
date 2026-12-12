-- Members cannot insert jobs directly; analysts and above request research through this function,
-- which checks the role, rejects deleted businesses and reuses an in-flight job (idempotent).
CREATE FUNCTION app.request_business_research(p_workspace_id uuid, p_business_id uuid, p_correlation_id uuid)
RETURNS TABLE (job_id uuid, created boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  uid uuid := app.current_user_id();
  existing uuid;
  new_id uuid;
BEGIN
  IF uid IS NULL OR NOT app.has_workspace_role(p_workspace_id, 'analyst') THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;
  PERFORM 1 FROM public.businesses
  WHERE id = p_business_id AND workspace_id = p_workspace_id AND deleted_at IS NULL
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'business not found' USING ERRCODE = 'P0002';
  END IF;
  SELECT j.id INTO existing FROM public.jobs j
  WHERE j.business_id = p_business_id AND j.job_type = 'business_research'
    AND j.status IN ('queued', 'delayed', 'running')
  ORDER BY j.created_at DESC LIMIT 1;
  IF existing IS NOT NULL THEN
    RETURN QUERY SELECT existing, false;
    RETURN;
  END IF;
  INSERT INTO public.jobs (workspace_id, business_id, job_type, queue_name, correlation_id, initiated_by)
  VALUES (p_workspace_id, p_business_id, 'business_research', 'business-research', p_correlation_id, uid)
  RETURNING id INTO new_id;
  INSERT INTO public.audit_logs (workspace_id, actor_id, action, resource_type, resource_id, metadata)
  VALUES (p_workspace_id, uid, 'business.research_requested', 'business', p_business_id,
          jsonb_build_object('job_id', new_id));
  RETURN QUERY SELECT new_id, true;
END;
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION app.request_business_research(uuid, uuid, uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.request_business_research(uuid, uuid, uuid) TO authenticated;
