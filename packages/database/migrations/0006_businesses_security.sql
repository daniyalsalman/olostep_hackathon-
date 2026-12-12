-- Security for business tables. Read: any workspace member. Write: admins and owners
-- (permission businesses:manage). Profile snapshots are append-only for users.

REVOKE ALL ON public.businesses, public.business_locations, public.business_services,
  public.business_products, public.brand_aliases, public.business_identifiers,
  public.business_profiles FROM anon, authenticated;--> statement-breakpoint

GRANT SELECT, INSERT, UPDATE ON public.businesses TO authenticated;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON public.business_locations, public.business_services,
  public.business_products, public.brand_aliases, public.business_identifiers TO authenticated;--> statement-breakpoint
GRANT SELECT, INSERT ON public.business_profiles TO authenticated;--> statement-breakpoint

CREATE TRIGGER businesses_set_updated_at BEFORE UPDATE ON public.businesses
  FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();--> statement-breakpoint

-- A business never moves between workspaces.
CREATE FUNCTION app.prevent_workspace_change() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NEW.workspace_id IS DISTINCT FROM OLD.workspace_id THEN
    RAISE EXCEPTION 'workspace_id is immutable' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION app.prevent_workspace_change() FROM PUBLIC;--> statement-breakpoint
CREATE TRIGGER businesses_workspace_immutable BEFORE UPDATE ON public.businesses
  FOR EACH ROW EXECUTE FUNCTION app.prevent_workspace_change();--> statement-breakpoint

CREATE POLICY businesses_select ON public.businesses FOR SELECT TO authenticated
  USING (deleted_at IS NULL AND app.has_workspace_role(workspace_id, 'viewer'));--> statement-breakpoint
CREATE POLICY businesses_insert ON public.businesses FOR INSERT TO authenticated
  WITH CHECK (app.has_workspace_role(workspace_id, 'admin') AND deleted_at IS NULL);--> statement-breakpoint
-- Soft delete is an UPDATE setting deleted_at; the row then leaves the SELECT policy.
CREATE POLICY businesses_update ON public.businesses FOR UPDATE TO authenticated
  USING (deleted_at IS NULL AND app.has_workspace_role(workspace_id, 'admin'))
  WITH CHECK (app.has_workspace_role(workspace_id, 'admin'));--> statement-breakpoint

-- Child tables: identical rules, also requiring the parent business to be live.
DO $$
DECLARE tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['business_locations','business_services','business_products',
                             'brand_aliases','business_identifiers'] LOOP
    EXECUTE format($f$
      CREATE POLICY %1$s_select ON public.%1$I FOR SELECT TO authenticated
        USING (app.has_workspace_role(workspace_id, 'viewer')
               AND EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = business_id AND b.deleted_at IS NULL));
      CREATE POLICY %1$s_write ON public.%1$I FOR ALL TO authenticated
        USING (app.has_workspace_role(workspace_id, 'admin'))
        WITH CHECK (app.has_workspace_role(workspace_id, 'admin')
                    AND EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = business_id AND b.deleted_at IS NULL));
    $f$, tbl);
  END LOOP;
END;
$$;--> statement-breakpoint

CREATE POLICY business_profiles_select ON public.business_profiles FOR SELECT TO authenticated
  USING (app.has_workspace_role(workspace_id, 'viewer'));--> statement-breakpoint
CREATE POLICY business_profiles_insert ON public.business_profiles FOR INSERT TO authenticated
  WITH CHECK (app.has_workspace_role(workspace_id, 'admin') AND changed_by = app.current_user_id());
