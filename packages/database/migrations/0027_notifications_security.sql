-- Security for notifications (Module 17). Notifications are private to their recipient: a user
-- reads and marks read only their own rows, in workspaces they still belong to. Rows are created
-- by the worker. Preferences are per user; alert thresholds are business settings (admins).

REVOKE ALL ON public.notifications, public.notification_preferences, public.alert_settings FROM anon, authenticated;--> statement-breakpoint
GRANT SELECT ON public.notifications TO authenticated;--> statement-breakpoint
GRANT UPDATE (read_at) ON public.notifications TO authenticated;--> statement-breakpoint
GRANT SELECT, INSERT ON public.notification_preferences TO authenticated;--> statement-breakpoint
GRANT UPDATE (in_app, email) ON public.notification_preferences TO authenticated;--> statement-breakpoint
GRANT SELECT, INSERT ON public.alert_settings TO authenticated;--> statement-breakpoint
GRANT UPDATE (enabled, min_sample, change_points) ON public.alert_settings TO authenticated;--> statement-breakpoint

CREATE POLICY notifications_select ON public.notifications FOR SELECT TO authenticated
  USING (user_id = app.current_user_id() AND app.has_workspace_role(workspace_id, 'viewer'));--> statement-breakpoint
CREATE POLICY notifications_mark_read ON public.notifications FOR UPDATE TO authenticated
  USING (user_id = app.current_user_id() AND app.has_workspace_role(workspace_id, 'viewer'))
  WITH CHECK (user_id = app.current_user_id());--> statement-breakpoint

CREATE POLICY notification_preferences_select ON public.notification_preferences FOR SELECT TO authenticated
  USING (user_id = app.current_user_id() AND app.has_workspace_role(workspace_id, 'viewer'));--> statement-breakpoint
CREATE POLICY notification_preferences_insert ON public.notification_preferences FOR INSERT TO authenticated
  WITH CHECK (user_id = app.current_user_id() AND app.has_workspace_role(workspace_id, 'viewer'));--> statement-breakpoint
CREATE POLICY notification_preferences_update ON public.notification_preferences FOR UPDATE TO authenticated
  USING (user_id = app.current_user_id() AND app.has_workspace_role(workspace_id, 'viewer'))
  WITH CHECK (user_id = app.current_user_id());--> statement-breakpoint
CREATE TRIGGER notification_preferences_set_updated_at BEFORE UPDATE ON public.notification_preferences
  FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();--> statement-breakpoint

CREATE POLICY alert_settings_select ON public.alert_settings FOR SELECT TO authenticated
  USING (app.has_workspace_role(workspace_id, 'viewer'));--> statement-breakpoint
CREATE POLICY alert_settings_insert ON public.alert_settings FOR INSERT TO authenticated
  WITH CHECK (app.has_workspace_role(workspace_id, 'admin')
              AND EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = business_id AND b.deleted_at IS NULL));--> statement-breakpoint
CREATE POLICY alert_settings_update ON public.alert_settings FOR UPDATE TO authenticated
  USING (app.has_workspace_role(workspace_id, 'admin'))
  WITH CHECK (app.has_workspace_role(workspace_id, 'admin'));--> statement-breakpoint
CREATE TRIGGER alert_settings_set_updated_at BEFORE UPDATE ON public.alert_settings
  FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();
