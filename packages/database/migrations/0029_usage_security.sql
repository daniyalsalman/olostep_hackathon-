-- Security for usage and budgets (Module 18). Usage events are written by the worker only and
-- readable by analysts and above (usage:read). Budgets: read by analysts+, set by admins+.

REVOKE ALL ON public.usage_events, public.workspace_limits FROM anon, authenticated;--> statement-breakpoint
GRANT SELECT ON public.usage_events TO authenticated;--> statement-breakpoint
GRANT SELECT, INSERT ON public.workspace_limits TO authenticated;--> statement-breakpoint
GRANT UPDATE (monthly_budget_usd, max_requests_per_run, alert_threshold) ON public.workspace_limits TO authenticated;--> statement-breakpoint

CREATE POLICY usage_events_select ON public.usage_events FOR SELECT TO authenticated
  USING (app.has_workspace_role(workspace_id, 'analyst'));--> statement-breakpoint
CREATE POLICY workspace_limits_select ON public.workspace_limits FOR SELECT TO authenticated
  USING (app.has_workspace_role(workspace_id, 'analyst'));--> statement-breakpoint
CREATE POLICY workspace_limits_insert ON public.workspace_limits FOR INSERT TO authenticated
  WITH CHECK (app.has_workspace_role(workspace_id, 'admin'));--> statement-breakpoint
CREATE POLICY workspace_limits_update ON public.workspace_limits FOR UPDATE TO authenticated
  USING (app.has_workspace_role(workspace_id, 'admin'))
  WITH CHECK (app.has_workspace_role(workspace_id, 'admin'));--> statement-breakpoint
CREATE TRIGGER workspace_limits_set_updated_at BEFORE UPDATE ON public.workspace_limits
  FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();
