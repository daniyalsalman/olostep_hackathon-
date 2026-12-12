-- Monitoring (Module 09). Configs: members read, admins write. Runs are created, cancelled and
-- retried only through the role-checked functions below; observations stay worker-written.

REVOKE ALL ON public.monitoring_configs, public.monitoring_runs FROM anon, authenticated;--> statement-breakpoint
GRANT SELECT, INSERT ON public.monitoring_configs TO authenticated;--> statement-breakpoint
GRANT UPDATE (providers, modes, repetition_count, max_prompts, frequency, enabled, geo_country, geo_city)
  ON public.monitoring_configs TO authenticated;--> statement-breakpoint
GRANT SELECT ON public.monitoring_runs TO authenticated;--> statement-breakpoint

CREATE POLICY monitoring_configs_select ON public.monitoring_configs FOR SELECT TO authenticated
  USING (app.has_workspace_role(workspace_id, 'viewer'));--> statement-breakpoint
CREATE POLICY monitoring_configs_insert ON public.monitoring_configs FOR INSERT TO authenticated
  WITH CHECK (app.has_workspace_role(workspace_id, 'admin')
              AND EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = business_id AND b.deleted_at IS NULL));--> statement-breakpoint
CREATE POLICY monitoring_configs_update ON public.monitoring_configs FOR UPDATE TO authenticated
  USING (app.has_workspace_role(workspace_id, 'admin'))
  WITH CHECK (app.has_workspace_role(workspace_id, 'admin'));--> statement-breakpoint
CREATE POLICY monitoring_runs_select ON public.monitoring_runs FOR SELECT TO authenticated
  USING (app.has_workspace_role(workspace_id, 'viewer')
         AND EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = business_id AND b.deleted_at IS NULL));--> statement-breakpoint

CREATE FUNCTION app.monitoring_next_run(p_frequency public.monitoring_frequency, p_from timestamptz)
RETURNS timestamptz LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT CASE p_frequency
    WHEN 'daily' THEN p_from + interval '1 day'
    WHEN 'weekly' THEN p_from + interval '7 days'
    WHEN 'monthly' THEN p_from + interval '1 month'
    ELSE NULL END;
$$;--> statement-breakpoint

-- Stamps the editor and (re)schedules when frequency or enablement changes.
CREATE FUNCTION app.monitoring_configs_stamp() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  NEW.updated_at := now();
  NEW.updated_by := coalesce(app.current_user_id(), NEW.updated_by);
  IF TG_OP = 'INSERT' OR NEW.frequency IS DISTINCT FROM OLD.frequency OR NEW.enabled IS DISTINCT FROM OLD.enabled THEN
    NEW.next_run_at := CASE WHEN NEW.enabled AND NEW.frequency <> 'manual' THEN now() ELSE NULL END;
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION app.monitoring_configs_stamp() FROM PUBLIC;--> statement-breakpoint
CREATE TRIGGER monitoring_configs_stamp BEFORE INSERT OR UPDATE ON public.monitoring_configs
  FOR EACH ROW EXECUTE FUNCTION app.monitoring_configs_stamp();--> statement-breakpoint

-- Internal: freezes the config and the top approved prompts into a run plus its execution job.
-- Not granted to users; called by the request function and by the worker scheduler.
CREATE FUNCTION app.create_monitoring_run(
  p_workspace_id uuid, p_business_id uuid, p_trigger public.monitoring_trigger,
  p_slot text, p_actor uuid, p_correlation_id uuid
) RETURNS TABLE (run_id uuid, job_id uuid, created boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  cfg public.monitoring_configs%ROWTYPE;
  existing public.monitoring_runs%ROWTYPE;
  v_prompts jsonb;
  v_prompt_count int;
  v_snapshot jsonb;
  v_job uuid;
  v_run uuid;
BEGIN
  PERFORM 1 FROM public.businesses
  WHERE id = p_business_id AND workspace_id = p_workspace_id AND deleted_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'business not found' USING ERRCODE = 'P0002';
  END IF;
  SELECT * INTO existing FROM public.monitoring_runs r
  WHERE r.business_id = p_business_id AND r.sampling_slot = p_slot;
  IF FOUND THEN
    RETURN QUERY SELECT existing.id, existing.job_id, false;
    RETURN;
  END IF;
  SELECT * INTO cfg FROM public.monitoring_configs c
  WHERE c.business_id = p_business_id AND c.workspace_id = p_workspace_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'monitoring is not configured' USING ERRCODE = '22023';
  END IF;
  SELECT coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'version', p.prompt_version, 'text', p.text)
                            ORDER BY p.priority DESC, p.id), '[]'::jsonb), count(*)
    INTO v_prompts, v_prompt_count
  FROM (SELECT * FROM public.prompts
        WHERE business_id = p_business_id AND workspace_id = p_workspace_id AND status = 'approved'
        ORDER BY priority DESC, id LIMIT cfg.max_prompts) p;
  IF v_prompt_count = 0 THEN
    RAISE EXCEPTION 'no approved prompts' USING ERRCODE = '22023';
  END IF;
  v_snapshot := jsonb_build_object(
    'providers', to_jsonb(cfg.providers), 'modes', to_jsonb(cfg.modes),
    'repetitionCount', cfg.repetition_count,
    'geo', jsonb_build_object('country', cfg.geo_country, 'city', cfg.geo_city),
    'prompts', v_prompts);
  INSERT INTO public.jobs (workspace_id, business_id, job_type, queue_name, correlation_id, initiated_by)
  VALUES (p_workspace_id, p_business_id, 'monitoring_run', 'monitoring-runs', p_correlation_id, p_actor)
  RETURNING id INTO v_job;
  INSERT INTO public.monitoring_runs (workspace_id, business_id, trigger, triggered_by, sampling_slot,
                                      config_snapshot, config_hash, job_id, total_tasks)
  VALUES (p_workspace_id, p_business_id, p_trigger, p_actor, p_slot, v_snapshot,
          md5((v_snapshot - 'prompts')::text || (SELECT string_agg(e->>'id' || ':' || (e->>'version'), ',') FROM jsonb_array_elements(v_prompts) e)),
          v_job,
          v_prompt_count * cardinality(cfg.providers) * cardinality(cfg.modes) * cfg.repetition_count)
  RETURNING id INTO v_run;
  UPDATE public.jobs SET input_metadata = jsonb_build_object('runId', v_run) WHERE id = v_job;
  INSERT INTO public.audit_logs (workspace_id, actor_id, action, resource_type, resource_id, metadata)
  VALUES (p_workspace_id, p_actor, 'monitoring.run_created', 'business', p_business_id,
          jsonb_build_object('run_id', v_run, 'job_id', v_job, 'trigger', p_trigger));
  RETURN QUERY SELECT v_run, v_job, true;
END;
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION app.create_monitoring_run(uuid, uuid, public.monitoring_trigger, text, uuid, uuid) FROM PUBLIC;--> statement-breakpoint

-- Manual scan. The client's request key makes browser retries return the same run.
CREATE FUNCTION app.request_monitoring_run(p_workspace_id uuid, p_business_id uuid, p_request_key uuid, p_correlation_id uuid)
RETURNS TABLE (run_id uuid, job_id uuid, created boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE uid uuid := app.current_user_id();
BEGIN
  IF uid IS NULL OR NOT app.has_workspace_role(p_workspace_id, 'admin') THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY SELECT * FROM app.create_monitoring_run(p_workspace_id, p_business_id, 'manual',
                                                       'manual:' || p_request_key::text, uid, p_correlation_id);
END;
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION app.request_monitoring_run(uuid, uuid, uuid, uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.request_monitoring_run(uuid, uuid, uuid, uuid) TO authenticated;--> statement-breakpoint

CREATE FUNCTION app.cancel_monitoring_run(p_workspace_id uuid, p_run_id uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE uid uuid := app.current_user_id(); v_job uuid;
BEGIN
  IF uid IS NULL OR NOT app.has_workspace_role(p_workspace_id, 'admin') THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;
  PERFORM 1 FROM public.monitoring_runs WHERE id = p_run_id AND workspace_id = p_workspace_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'run not found' USING ERRCODE = 'P0002';
  END IF;
  UPDATE public.monitoring_runs SET status = 'cancelled', completed_at = now()
  WHERE id = p_run_id AND status IN ('queued', 'preparing', 'running')
  RETURNING job_id INTO v_job;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'run cannot be cancelled' USING ERRCODE = '55000';
  END IF;
  UPDATE public.jobs SET status = 'cancelled', completed_at = now()
  WHERE id = v_job AND status IN ('queued', 'delayed');
  INSERT INTO public.audit_logs (workspace_id, actor_id, action, resource_type, resource_id)
  VALUES (p_workspace_id, uid, 'monitoring.run_cancelled', 'monitoring_run', p_run_id);
  RETURN true;
END;
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION app.cancel_monitoring_run(uuid, uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.cancel_monitoring_run(uuid, uuid) TO authenticated;--> statement-breakpoint

-- Retries the failed tasks of a finished run with a fresh job; successful observations are kept.
CREATE FUNCTION app.retry_monitoring_run(p_workspace_id uuid, p_run_id uuid, p_correlation_id uuid)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE uid uuid := app.current_user_id(); v_run public.monitoring_runs%ROWTYPE; v_job uuid;
BEGIN
  IF uid IS NULL OR NOT app.has_workspace_role(p_workspace_id, 'admin') THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_run FROM public.monitoring_runs WHERE id = p_run_id AND workspace_id = p_workspace_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'run not found' USING ERRCODE = 'P0002';
  END IF;
  IF v_run.status NOT IN ('failed', 'partially_completed') THEN
    RAISE EXCEPTION 'only failed or partially completed runs can be retried' USING ERRCODE = '55000';
  END IF;
  INSERT INTO public.jobs (workspace_id, business_id, job_type, queue_name, correlation_id, initiated_by, input_metadata)
  VALUES (p_workspace_id, v_run.business_id, 'monitoring_run', 'monitoring-runs', p_correlation_id, uid,
          jsonb_build_object('runId', p_run_id, 'retry', v_run.retry_count + 1))
  RETURNING id INTO v_job;
  UPDATE public.monitoring_runs
  SET status = 'queued', job_id = v_job, retry_count = retry_count + 1, completed_at = NULL, error = NULL
  WHERE id = p_run_id;
  INSERT INTO public.audit_logs (workspace_id, actor_id, action, resource_type, resource_id, metadata)
  VALUES (p_workspace_id, uid, 'monitoring.run_retried', 'monitoring_run', p_run_id, jsonb_build_object('job_id', v_job));
  RETURN v_job;
END;
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION app.retry_monitoring_run(uuid, uuid, uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.retry_monitoring_run(uuid, uuid, uuid) TO authenticated;
