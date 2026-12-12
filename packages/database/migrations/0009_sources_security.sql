-- Research data is written only by the worker (privileged); members may read it.
REVOKE ALL ON public.discovered_urls, public.crawled_pages FROM anon, authenticated;--> statement-breakpoint
GRANT SELECT ON public.discovered_urls, public.crawled_pages TO authenticated;--> statement-breakpoint
CREATE POLICY discovered_urls_select ON public.discovered_urls FOR SELECT TO authenticated
  USING (app.has_workspace_role(workspace_id, 'viewer'));--> statement-breakpoint
CREATE POLICY crawled_pages_select ON public.crawled_pages FOR SELECT TO authenticated
  USING (app.has_workspace_role(workspace_id, 'viewer'));--> statement-breakpoint
-- jobs.business_id must reference a business in the same workspace.
ALTER TABLE public.jobs
  ADD CONSTRAINT jobs_business_fk FOREIGN KEY (business_id, workspace_id)
  REFERENCES public.businesses (id, workspace_id) ON DELETE CASCADE;
