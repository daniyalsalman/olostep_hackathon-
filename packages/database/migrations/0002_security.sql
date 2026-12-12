-- Security layer for identity, workspace, job and audit tables (hand-written; see docs/SECURITY.md).
--
-- Model:
--   * Browser/user-facing access runs as the `authenticated` role with RLS enforced.
--     The server reproduces this through `withUserContext` (packages/database/src/rls.ts).
--   * Privileged server/worker code uses the table-owner connection, which bypasses RLS; it must
--     scope every query by workspace explicitly (spec Module 02).
--   * Multi-row writes that would otherwise need privileged access (creating a workspace together
--     with its owner membership) go through SECURITY DEFINER functions in the private `app` schema.
--   * Every helper pins `search_path = ''` and schema-qualifies every reference.

CREATE SCHEMA IF NOT EXISTS app;--> statement-breakpoint
REVOKE ALL ON SCHEMA app FROM PUBLIC;--> statement-breakpoint
GRANT USAGE ON SCHEMA app TO authenticated;--> statement-breakpoint

-- Profiles belong to Supabase Auth identities; deleting the identity deletes the profile and,
-- through cascades, its memberships. Workspaces block deletion of their owner (ON DELETE RESTRICT)
-- until ownership is transferred or the workspace is deleted.
ALTER TABLE public.users
  ADD CONSTRAINT users_auth_user_id_auth_users_fk
  FOREIGN KEY (auth_user_id) REFERENCES auth.users (id) ON DELETE CASCADE;--> statement-breakpoint

-- ---------------------------------------------------------------------------------------------
-- Profile provisioning from auth.users
-- ---------------------------------------------------------------------------------------------

CREATE FUNCTION app.handle_auth_user_change() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.users (auth_user_id, email, display_name)
    VALUES (
      NEW.id,
      NEW.email,
      left(nullif(trim(NEW.raw_user_meta_data ->> 'display_name'), ''), 100)
    )
    ON CONFLICT (auth_user_id) DO NOTHING;
  ELSIF NEW.email IS DISTINCT FROM OLD.email THEN
    UPDATE public.users SET email = NEW.email, updated_at = now() WHERE auth_user_id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION app.handle_auth_user_change() FROM PUBLIC;--> statement-breakpoint

CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION app.handle_auth_user_change();--> statement-breakpoint
CREATE TRIGGER on_auth_user_email_updated AFTER UPDATE OF email ON auth.users
  FOR EACH ROW EXECUTE FUNCTION app.handle_auth_user_change();--> statement-breakpoint

-- ---------------------------------------------------------------------------------------------
-- Authorization helpers
-- ---------------------------------------------------------------------------------------------

-- Profile id of the current Supabase user, or NULL when unauthenticated.
CREATE FUNCTION app.current_user_id() RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT u.id FROM public.users u WHERE u.auth_user_id = auth.uid()
$$;--> statement-breakpoint

-- Role hierarchy; mirrors ROLE_RANK in packages/auth.
CREATE FUNCTION app.role_rank(r public.workspace_role) RETURNS integer
LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT CASE r WHEN 'owner' THEN 4 WHEN 'admin' THEN 3 WHEN 'analyst' THEN 2 WHEN 'viewer' THEN 1 END
$$;--> statement-breakpoint

-- True when the current user is an active member of a live workspace with at least `min_role`.
-- SECURITY DEFINER so policies on workspace_members can call it without recursive RLS.
CREATE FUNCTION app.has_workspace_role(ws uuid, min_role public.workspace_role) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.workspace_members m
    JOIN public.workspaces w ON w.id = m.workspace_id
    WHERE m.workspace_id = ws
      AND m.user_id = app.current_user_id()
      AND m.status = 'active'
      AND w.deleted_at IS NULL
      AND app.role_rank(m.role) >= app.role_rank(min_role)
  )
$$;--> statement-breakpoint

-- True when the current user and `other_user` are active members of a common live workspace.
CREATE FUNCTION app.shares_workspace_with(other_user uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.workspace_members mine
    JOIN public.workspace_members theirs ON theirs.workspace_id = mine.workspace_id
    JOIN public.workspaces w ON w.id = mine.workspace_id
    WHERE mine.user_id = app.current_user_id()
      AND theirs.user_id = other_user
      AND mine.status = 'active'
      AND w.deleted_at IS NULL
  )
$$;--> statement-breakpoint

-- Creates a workspace owned by the caller, its owner membership and an audit entry, atomically.
CREATE FUNCTION app.create_workspace(p_name text, p_slug text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  uid uuid := app.current_user_id();
  ws uuid;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'not authenticated' USING ERRCODE = '42501';
  END IF;
  INSERT INTO public.workspaces (name, slug, owner_user_id)
  VALUES (p_name, p_slug, uid)
  RETURNING id INTO ws;
  INSERT INTO public.workspace_members (workspace_id, user_id, role) VALUES (ws, uid, 'owner');
  INSERT INTO public.audit_logs (workspace_id, actor_id, action, resource_type, resource_id)
  VALUES (ws, uid, 'workspace.created', 'workspace', ws);
  RETURN ws;
END;
$$;--> statement-breakpoint

REVOKE ALL ON FUNCTION app.current_user_id() FROM PUBLIC;--> statement-breakpoint
REVOKE ALL ON FUNCTION app.role_rank(public.workspace_role) FROM PUBLIC;--> statement-breakpoint
REVOKE ALL ON FUNCTION app.has_workspace_role(uuid, public.workspace_role) FROM PUBLIC;--> statement-breakpoint
REVOKE ALL ON FUNCTION app.shares_workspace_with(uuid) FROM PUBLIC;--> statement-breakpoint
REVOKE ALL ON FUNCTION app.create_workspace(text, text) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.current_user_id() TO authenticated;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.role_rank(public.workspace_role) TO authenticated;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.has_workspace_role(uuid, public.workspace_role) TO authenticated;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.shares_workspace_with(uuid) TO authenticated;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.create_workspace(text, text) TO authenticated;--> statement-breakpoint

-- ---------------------------------------------------------------------------------------------
-- Table privileges. Supabase grants broad default privileges on public tables; replace them with
-- explicit, column-scoped grants. `anon` gets nothing.
-- ---------------------------------------------------------------------------------------------

REVOKE ALL ON public.users, public.workspaces, public.workspace_members,
  public.workspace_invitations, public.jobs, public.audit_logs FROM anon, authenticated;--> statement-breakpoint

GRANT SELECT ON public.users TO authenticated;--> statement-breakpoint
GRANT UPDATE (display_name) ON public.users TO authenticated;--> statement-breakpoint

GRANT SELECT ON public.workspaces TO authenticated;--> statement-breakpoint
GRANT UPDATE (name, slug) ON public.workspaces TO authenticated;--> statement-breakpoint

GRANT SELECT ON public.workspace_members TO authenticated;--> statement-breakpoint
GRANT UPDATE (role, status) ON public.workspace_members TO authenticated;--> statement-breakpoint
GRANT DELETE ON public.workspace_members TO authenticated;--> statement-breakpoint

-- token_hash is deliberately not readable by users.
GRANT SELECT (id, workspace_id, email, role, invited_by, expires_at, accepted_at, created_at)
  ON public.workspace_invitations TO authenticated;--> statement-breakpoint
GRANT INSERT (workspace_id, email, role, token_hash, invited_by, expires_at)
  ON public.workspace_invitations TO authenticated;--> statement-breakpoint
GRANT DELETE ON public.workspace_invitations TO authenticated;--> statement-breakpoint

GRANT SELECT ON public.jobs TO authenticated;--> statement-breakpoint
GRANT SELECT ON public.audit_logs TO authenticated;--> statement-breakpoint

-- ---------------------------------------------------------------------------------------------
-- Row-level security policies
-- ---------------------------------------------------------------------------------------------

CREATE POLICY users_select ON public.users FOR SELECT TO authenticated
  USING (auth_user_id = auth.uid() OR app.shares_workspace_with(id));--> statement-breakpoint
CREATE POLICY users_update_self ON public.users FOR UPDATE TO authenticated
  USING (auth_user_id = auth.uid()) WITH CHECK (auth_user_id = auth.uid());--> statement-breakpoint

CREATE POLICY workspaces_select ON public.workspaces FOR SELECT TO authenticated
  USING (app.has_workspace_role(id, 'viewer'));--> statement-breakpoint
CREATE POLICY workspaces_update ON public.workspaces FOR UPDATE TO authenticated
  USING (app.has_workspace_role(id, 'admin')) WITH CHECK (app.has_workspace_role(id, 'admin'));--> statement-breakpoint

CREATE POLICY workspace_members_select ON public.workspace_members FOR SELECT TO authenticated
  USING (app.has_workspace_role(workspace_id, 'viewer'));--> statement-breakpoint
-- Admins manage non-owner members and can never grant ownership.
CREATE POLICY workspace_members_update ON public.workspace_members FOR UPDATE TO authenticated
  USING (app.has_workspace_role(workspace_id, 'admin') AND role <> 'owner')
  WITH CHECK (app.has_workspace_role(workspace_id, 'admin') AND role <> 'owner');--> statement-breakpoint
-- Admins remove non-owner members; any non-owner member may leave.
CREATE POLICY workspace_members_delete ON public.workspace_members FOR DELETE TO authenticated
  USING (
    role <> 'owner'
    AND (app.has_workspace_role(workspace_id, 'admin') OR user_id = app.current_user_id())
  );--> statement-breakpoint

CREATE POLICY workspace_invitations_select ON public.workspace_invitations FOR SELECT TO authenticated
  USING (app.has_workspace_role(workspace_id, 'admin'));--> statement-breakpoint
CREATE POLICY workspace_invitations_insert ON public.workspace_invitations FOR INSERT TO authenticated
  WITH CHECK (
    app.has_workspace_role(workspace_id, 'admin') AND invited_by = app.current_user_id()
  );--> statement-breakpoint
CREATE POLICY workspace_invitations_delete ON public.workspace_invitations FOR DELETE TO authenticated
  USING (app.has_workspace_role(workspace_id, 'admin'));--> statement-breakpoint

-- Jobs and audit logs are written only by privileged server code.
CREATE POLICY jobs_select ON public.jobs FOR SELECT TO authenticated
  USING (app.has_workspace_role(workspace_id, 'viewer'));--> statement-breakpoint
CREATE POLICY audit_logs_select ON public.audit_logs FOR SELECT TO authenticated
  USING (workspace_id IS NOT NULL AND app.has_workspace_role(workspace_id, 'admin'));
