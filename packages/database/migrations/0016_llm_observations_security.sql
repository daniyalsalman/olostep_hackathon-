-- Observation rows are written by trusted worker processors; workspace members can read them.
REVOKE ALL ON public.llm_observations FROM anon, authenticated;--> statement-breakpoint
GRANT SELECT ON public.llm_observations TO authenticated;--> statement-breakpoint
CREATE POLICY llm_observations_select ON public.llm_observations FOR SELECT TO authenticated
  USING (app.has_workspace_role(workspace_id, 'viewer')
         AND EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = business_id AND b.deleted_at IS NULL));--> statement-breakpoint

-- User requests are authorized and persisted here. Queue payloads contain only the resulting job ID.
CREATE FUNCTION app.request_prompt_observations(
  p_workspace_id uuid,
  p_business_id uuid,
  p_prompt_ids uuid[],
  p_providers text[],
  p_modes text[],
  p_request_key uuid,
  p_correlation_id uuid
) RETURNS TABLE (job_id uuid, created boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  uid uuid := app.current_user_id();
  existing uuid;
  new_id uuid;
  request_key text;
  prompt_count integer;
BEGIN
  IF uid IS NULL OR NOT app.has_workspace_role(p_workspace_id, 'analyst') THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;
  IF coalesce(cardinality(p_prompt_ids), 0) NOT BETWEEN 1 AND 30
     OR coalesce(cardinality(p_providers), 0) NOT BETWEEN 1 AND 3
     OR coalesce(cardinality(p_modes), 0) NOT BETWEEN 1 AND 2
     OR p_request_key IS NULL
     OR array_length(p_prompt_ids, 1) <> (SELECT count(DISTINCT value) FROM unnest(p_prompt_ids) value)
     OR array_length(p_providers, 1) <> (SELECT count(DISTINCT value) FROM unnest(p_providers) value)
     OR array_length(p_modes, 1) <> (SELECT count(DISTINCT value) FROM unnest(p_modes) value)
     OR cardinality(p_prompt_ids) * cardinality(p_providers) * cardinality(p_modes) > 60
     OR EXISTS (SELECT 1 FROM unnest(p_providers) p WHERE p NOT IN ('openai', 'anthropic', 'gemini'))
     OR EXISTS (SELECT 1 FROM unnest(p_modes) m WHERE m NOT IN ('model_only', 'web_grounded')) THEN
    RAISE EXCEPTION 'invalid observation request' USING ERRCODE = '22023';
  END IF;
  PERFORM 1 FROM public.businesses
  WHERE id = p_business_id AND workspace_id = p_workspace_id AND deleted_at IS NULL
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'business not found' USING ERRCODE = 'P0002';
  END IF;
  SELECT count(*) INTO prompt_count FROM public.prompts
  WHERE business_id = p_business_id AND workspace_id = p_workspace_id
    AND status = 'approved' AND id = ANY(p_prompt_ids);
  IF prompt_count <> cardinality(p_prompt_ids) THEN
    RAISE EXCEPTION 'approved prompts not found' USING ERRCODE = 'P0002';
  END IF;

  request_key := md5(p_request_key::text || jsonb_build_object(
    'businessId', p_business_id,
    'promptIds', (SELECT jsonb_agg(id ORDER BY id) FROM (SELECT DISTINCT unnest(p_prompt_ids) AS id) ids),
    'providers', (SELECT jsonb_agg(provider ORDER BY provider) FROM (SELECT DISTINCT unnest(p_providers) AS provider) providers),
    'modes', (SELECT jsonb_agg(mode ORDER BY mode) FROM (SELECT DISTINCT unnest(p_modes) AS mode) modes)
  )::text);
  SELECT id INTO existing FROM public.jobs
  WHERE workspace_id = p_workspace_id AND idempotency_key = request_key
  LIMIT 1;
  IF existing IS NOT NULL THEN
    RETURN QUERY SELECT existing, false;
    RETURN;
  END IF;

  INSERT INTO public.jobs (workspace_id, business_id, job_type, queue_name, idempotency_key,
                           correlation_id, initiated_by, input_metadata)
  VALUES (p_workspace_id, p_business_id, 'llm_observation', 'llm-monitoring', request_key,
          p_correlation_id, uid, jsonb_build_object(
            'promptIds', p_prompt_ids,
            'providers', p_providers,
            'modes', p_modes
          ))
  RETURNING id INTO new_id;
  INSERT INTO public.audit_logs (workspace_id, actor_id, action, resource_type, resource_id, metadata)
  VALUES (p_workspace_id, uid, 'llm.observations_requested', 'business', p_business_id,
          jsonb_build_object('job_id', new_id, 'prompt_count', cardinality(p_prompt_ids),
                             'providers', p_providers, 'modes', p_modes));
  RETURN QUERY SELECT new_id, true;
END;
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION app.request_prompt_observations(uuid, uuid, uuid[], text[], text[], uuid, uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.request_prompt_observations(uuid, uuid, uuid[], text[], text[], uuid, uuid) TO authenticated;
