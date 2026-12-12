-- Security for reports (Module 16). Read: any workspace member (reports:read). Generation:
-- analysts and above (reports:generate), only through app.request_report. Report content is
-- written by the worker once; members can delete nothing and edit nothing.

REVOKE ALL ON public.reports FROM anon, authenticated;--> statement-breakpoint
GRANT SELECT ON public.reports TO authenticated;--> statement-breakpoint

CREATE POLICY reports_select ON public.reports FOR SELECT TO authenticated
  USING (app.has_workspace_role(workspace_id, 'viewer')
         AND EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = business_id AND b.deleted_at IS NULL));--> statement-breakpoint

-- Creates the job and the pending report atomically; the job payload then carries IDs only.
CREATE FUNCTION app.request_report(
  p_workspace_id uuid, p_business_id uuid, p_report_type public.report_type,
  p_period_start timestamptz, p_period_end timestamptz, p_correlation_id uuid)
RETURNS TABLE (report_id uuid, job_id uuid)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  uid uuid := app.current_user_id();
  v_job uuid;
  v_report uuid;
BEGIN
  IF uid IS NULL OR NOT app.has_workspace_role(p_workspace_id, 'analyst') THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;
  IF p_period_start >= p_period_end OR p_period_end > now() + interval '1 hour'
     OR p_period_end - p_period_start > interval '366 days' THEN
    RAISE EXCEPTION 'invalid report period' USING ERRCODE = '22023';
  END IF;
  PERFORM 1 FROM public.businesses
  WHERE id = p_business_id AND workspace_id = p_workspace_id AND deleted_at IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'business not found' USING ERRCODE = 'P0002';
  END IF;
  INSERT INTO public.jobs (workspace_id, business_id, job_type, queue_name, correlation_id, initiated_by)
  VALUES (p_workspace_id, p_business_id, 'report_generation', 'reporting', p_correlation_id, uid)
  RETURNING id INTO v_job;
  INSERT INTO public.reports (workspace_id, business_id, report_type, title, period_start, period_end, job_id, created_by)
  VALUES (p_workspace_id, p_business_id, p_report_type, initcap(replace(p_report_type::text, '_', ' ')),
          p_period_start, p_period_end, v_job, uid)
  RETURNING id INTO v_report;
  INSERT INTO public.audit_logs (workspace_id, actor_id, action, resource_type, resource_id, metadata)
  VALUES (p_workspace_id, uid, 'reports.generation_requested', 'report', v_report,
          jsonb_build_object('job_id', v_job, 'report_type', p_report_type));
  RETURN QUERY SELECT v_report, v_job;
END;
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION app.request_report(uuid, uuid, public.report_type, timestamptz, timestamptz, uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.request_report(uuid, uuid, public.report_type, timestamptz, timestamptz, uuid) TO authenticated;
