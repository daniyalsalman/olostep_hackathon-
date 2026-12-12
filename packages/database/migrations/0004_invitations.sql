-- Invitation lifecycle. Tokens are random 256-bit values; only their SHA-256 hex digest is stored.

-- At most one pending invitation per email per workspace (case-insensitive).
CREATE UNIQUE INDEX workspace_invitations_pending_email_key
  ON public.workspace_invitations (workspace_id, lower(email))
  WHERE accepted_at IS NULL;--> statement-breakpoint

-- What the holder of a link may learn before accepting: enough to decide, nothing more.
CREATE FUNCTION app.invitation_preview(p_token_hash text)
RETURNS TABLE (workspace_name text, role public.workspace_role, email text, status text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT w.name,
         i.role,
         i.email,
         CASE
           WHEN i.accepted_at IS NOT NULL THEN 'accepted'
           WHEN i.expires_at <= now() THEN 'expired'
           ELSE 'pending'
         END
  FROM public.workspace_invitations i
  JOIN public.workspaces w ON w.id = i.workspace_id
  WHERE i.token_hash = p_token_hash AND w.deleted_at IS NULL
$$;--> statement-breakpoint

-- Accepts an invitation for the current user. The signed-in email must match the invited email.
-- Errors use SQLSTATEs the API maps: P0002 not found, 22023 expired/used, 42501 wrong account.
CREATE FUNCTION app.accept_invitation(p_token_hash text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  uid uuid := app.current_user_id();
  my_email text;
  inv public.workspace_invitations%ROWTYPE;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'not authenticated' USING ERRCODE = '42501';
  END IF;

  SELECT i.* INTO inv
  FROM public.workspace_invitations i
  JOIN public.workspaces w ON w.id = i.workspace_id
  WHERE i.token_hash = p_token_hash AND w.deleted_at IS NULL
  FOR UPDATE OF i;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'invitation not found' USING ERRCODE = 'P0002';
  END IF;
  IF inv.accepted_at IS NOT NULL OR inv.expires_at <= now() THEN
    RAISE EXCEPTION 'invitation no longer valid' USING ERRCODE = '22023';
  END IF;

  SELECT u.email INTO my_email FROM public.users u WHERE u.id = uid;
  IF lower(my_email) <> lower(inv.email) THEN
    RAISE EXCEPTION 'invitation is for a different account' USING ERRCODE = '42501';
  END IF;

  -- Re-accepting as an existing member keeps the higher of the two roles; never touches owners.
  INSERT INTO public.workspace_members (workspace_id, user_id, role, invited_at)
  VALUES (inv.workspace_id, uid, inv.role, inv.created_at)
  ON CONFLICT (workspace_id, user_id) DO UPDATE
    SET role = CASE
          WHEN app.role_rank(EXCLUDED.role) > app.role_rank(public.workspace_members.role)
            AND public.workspace_members.role <> 'owner'
          THEN EXCLUDED.role ELSE public.workspace_members.role END,
        status = 'active';

  UPDATE public.workspace_invitations SET accepted_at = now() WHERE id = inv.id;

  INSERT INTO public.audit_logs (workspace_id, actor_id, action, resource_type, resource_id, metadata)
  VALUES (inv.workspace_id, uid, 'invitation.accepted', 'workspace_invitation', inv.id,
          jsonb_build_object('role', inv.role));

  RETURN inv.workspace_id;
END;
$$;--> statement-breakpoint

REVOKE ALL ON FUNCTION app.invitation_preview(text) FROM PUBLIC;--> statement-breakpoint
REVOKE ALL ON FUNCTION app.accept_invitation(text) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.invitation_preview(text) TO authenticated;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.accept_invitation(text) TO authenticated;
