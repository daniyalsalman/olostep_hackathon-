-- Classification results: members read; analysts may correct recommendation status and sentiment
-- (Module 11 "support human correction"); everything else is written by the worker.

REVOKE ALL ON public.observation_entities, public.observation_citations FROM anon, authenticated;--> statement-breakpoint
GRANT SELECT ON public.observation_entities, public.observation_citations TO authenticated;--> statement-breakpoint
GRANT UPDATE (recommendation_status, sentiment, list_position) ON public.observation_entities TO authenticated;--> statement-breakpoint

CREATE POLICY observation_entities_select ON public.observation_entities FOR SELECT TO authenticated
  USING (app.has_workspace_role(workspace_id, 'viewer')
         AND EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = business_id AND b.deleted_at IS NULL));--> statement-breakpoint
CREATE POLICY observation_entities_correct ON public.observation_entities FOR UPDATE TO authenticated
  USING (app.has_workspace_role(workspace_id, 'analyst'))
  WITH CHECK (app.has_workspace_role(workspace_id, 'analyst'));--> statement-breakpoint
CREATE POLICY observation_citations_select ON public.observation_citations FOR SELECT TO authenticated
  USING (app.has_workspace_role(workspace_id, 'viewer')
         AND EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = business_id AND b.deleted_at IS NULL));--> statement-breakpoint

-- A user edit is recorded as a human correction; reprocessing never overwrites corrected rows.
CREATE FUNCTION app.observation_entities_correction() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF app.current_user_id() IS NOT NULL THEN
    NEW.corrected_by := app.current_user_id();
    NEW.corrected_at := now();
    NEW.extraction_method := 'human';
    NEW.confidence := 1;
    NEW.mentioned := NEW.recommendation_status <> 'not_mentioned';
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION app.observation_entities_correction() FROM PUBLIC;--> statement-breakpoint
CREATE TRIGGER observation_entities_correction BEFORE UPDATE ON public.observation_entities
  FOR EACH ROW EXECUTE FUNCTION app.observation_entities_correction();
