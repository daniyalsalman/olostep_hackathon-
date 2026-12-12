-- Soft delete cannot be a plain user UPDATE: Postgres requires the updated row to remain visible
-- under the SELECT policy, which hides deleted businesses. This function performs the check itself.
CREATE FUNCTION app.soft_delete_business(p_workspace_id uuid, p_business_id uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  uid uuid := app.current_user_id();
BEGIN
  IF uid IS NULL OR NOT app.has_workspace_role(p_workspace_id, 'admin') THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;
  UPDATE public.businesses SET deleted_at = now()
  WHERE id = p_business_id AND workspace_id = p_workspace_id AND deleted_at IS NULL;
  IF NOT FOUND THEN
    RETURN false;
  END IF;
  INSERT INTO public.audit_logs (workspace_id, actor_id, action, resource_type, resource_id)
  VALUES (p_workspace_id, uid, 'business.deleted', 'business', p_business_id);
  RETURN true;
END;
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION app.soft_delete_business(uuid, uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.soft_delete_business(uuid, uuid) TO authenticated;
