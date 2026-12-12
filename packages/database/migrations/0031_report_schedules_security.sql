-- Security and lifecycle for scheduled reports (Module 16). Members read their workspace's
-- schedules; analysts and above create, edit and remove them. Generation itself is a worker action:
-- the scheduler creates the report rows with elevated credentials, so no client can force reports.

REVOKE ALL ON public.report_schedules FROM anon, authenticated;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON public.report_schedules TO authenticated;--> statement-breakpoint

CREATE POLICY report_schedules_select ON public.report_schedules FOR SELECT TO authenticated
  USING (app.has_workspace_role(workspace_id, 'viewer')
         AND EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = business_id AND b.deleted_at IS NULL));--> statement-breakpoint
CREATE POLICY report_schedules_insert ON public.report_schedules FOR INSERT TO authenticated
  WITH CHECK (app.has_workspace_role(workspace_id, 'analyst')
              AND EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = business_id AND b.deleted_at IS NULL));--> statement-breakpoint
CREATE POLICY report_schedules_update ON public.report_schedules FOR UPDATE TO authenticated
  USING (app.has_workspace_role(workspace_id, 'analyst'))
  WITH CHECK (app.has_workspace_role(workspace_id, 'analyst'));--> statement-breakpoint
CREATE POLICY report_schedules_delete ON public.report_schedules FOR DELETE TO authenticated
  USING (app.has_workspace_role(workspace_id, 'analyst'));--> statement-breakpoint

-- Calendar arithmetic for the next slot. Mirrors app.monitoring_next_run.
CREATE FUNCTION app.report_next_run(p_frequency public.report_frequency, p_from timestamptz)
RETURNS timestamptz LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT CASE p_frequency
    WHEN 'weekly' THEN p_from + interval '7 days'
    WHEN 'monthly' THEN p_from + interval '1 month'
    ELSE NULL END;
$$;--> statement-breakpoint

-- A new or re-enabled schedule starts one interval in the future; changing the cadence restarts the
-- clock. The scheduler advances next_run_at explicitly and is never overridden here.
CREATE FUNCTION app.report_schedules_stamp() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  NEW.updated_at := now();
  IF TG_OP = 'INSERT' OR NEW.frequency IS DISTINCT FROM OLD.frequency
     OR NEW.enabled IS DISTINCT FROM OLD.enabled THEN
    NEW.next_run_at := CASE WHEN NEW.enabled THEN app.report_next_run(NEW.frequency, now()) ELSE NULL END;
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint

CREATE TRIGGER report_schedules_stamp BEFORE INSERT OR UPDATE ON public.report_schedules
  FOR EACH ROW EXECUTE FUNCTION app.report_schedules_stamp();
