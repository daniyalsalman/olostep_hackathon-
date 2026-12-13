CREATE FUNCTION app.request_olostep_job(
  p_workspace_id uuid,
  p_job_type text,
  p_input_metadata jsonb,
  p_correlation_id uuid,
  p_idempotency_key text DEFAULT NULL
)
RETURNS TABLE (job_id uuid, created boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  uid uuid := app.current_user_id();
  existing uuid;
  new_id uuid;
  v_queue text := 'olostep-operations';
BEGIN
  IF uid IS NULL OR NOT app.has_workspace_role(p_workspace_id, 'analyst') THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;

  IF p_job_type NOT IN ('olostep_crawl','olostep_batch','olostep_answer','olostep_monitor') THEN
    RAISE EXCEPTION 'unknown job type %', p_job_type USING ERRCODE = '22023';
  END IF;

  IF p_idempotency_key IS NOT NULL THEN
    SELECT j.id INTO existing FROM public.jobs j
    WHERE j.workspace_id = p_workspace_id
      AND j.idempotency_key = p_idempotency_key
      AND j.status IN ('queued','delayed','running')
    ORDER BY j.created_at DESC LIMIT 1;
    IF existing IS NOT NULL THEN
      RETURN QUERY SELECT existing, false;
      RETURN;
    END IF;
  END IF;

  INSERT INTO public.jobs (
    workspace_id, job_type, queue_name, idempotency_key,
    correlation_id, initiated_by, input_metadata
  )
  VALUES (
    p_workspace_id, p_job_type, v_queue, p_idempotency_key,
    p_correlation_id, uid, p_input_metadata
  )
  RETURNING id INTO new_id;

  INSERT INTO public.audit_logs (
    workspace_id, actor_id, action, resource_type, resource_id, metadata
  )
  VALUES (
    p_workspace_id, uid, 'olostep.job_requested', 'olostep_job',
    new_id, jsonb_build_object('job_type', p_job_type)
  );

  RETURN QUERY SELECT new_id, true;
END;
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION app.request_olostep_job(uuid, text, jsonb, uuid, text) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.request_olostep_job(uuid, text, jsonb, uuid, text) TO authenticated;
