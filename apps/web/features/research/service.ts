import { assertCan } from "@avp/auth";
import {
  getBusinessProfile,
  listCrawledPages,
  listDiscoveredUrls,
  listResearchJobs,
  pgErrorCode,
  requestBusinessResearch,
  withUserContext,
} from "@avp/database";
import type { Enqueue } from "@avp/queue";
import { ApiError } from "@avp/validation";
import { randomUUID } from "node:crypto";
import { requireMembership, type RequestContext } from "../workspaces/service";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const notFound = () => new ApiError("RESOURCE_NOT_FOUND", "The requested resource was not found.");

/**
 * Starts website research for a business. The job row is created (or an in-flight one reused) in
 * PostgreSQL first, then enqueued; enqueueing is idempotent, so retrying after a queue error is safe.
 */
export async function startBusinessResearch(
  ctx: RequestContext,
  enqueue: Enqueue | null,
  workspaceId: string,
  businessId: string,
) {
  if (!enqueue) {
    throw new ApiError("SERVICE_UNAVAILABLE", "Background processing is not configured.");
  }
  const correlationId = randomUUID();
  const { jobId, created } = await withUserContext(ctx.db, ctx, async (tx) => {
    assertCan(await requireMembership(tx, workspaceId), "research:run");
    if (!UUID_RE.test(businessId)) throw notFound();
    const business = await getBusinessProfile(tx, workspaceId, businessId);
    if (!business) throw notFound();
    if (!business.website) {
      throw new ApiError("VALIDATION_FAILED", "Add a website to the business profile first.");
    }
    try {
      return await requestBusinessResearch(tx, workspaceId, businessId, correlationId);
    } catch (err) {
      if (pgErrorCode(err) === "P0002") throw notFound();
      throw err;
    }
  });
  await enqueue("business-research", {
    jobId,
    workspaceId,
    correlationId,
    requestedAt: new Date().toISOString(),
  });
  return { jobId, created };
}

/** Research status and results: recent jobs, discovered URLs and scraped page metadata. */
export function getBusinessResearch(ctx: RequestContext, workspaceId: string, businessId: string) {
  return withUserContext(ctx.db, ctx, async (tx) => {
    assertCan(await requireMembership(tx, workspaceId), "businesses:read");
    if (!UUID_RE.test(businessId)) throw notFound();
    if (!(await getBusinessProfile(tx, workspaceId, businessId))) throw notFound();
    const [jobs, urls, pages] = await Promise.all([
      listResearchJobs(tx, businessId),
      listDiscoveredUrls(tx, businessId),
      listCrawledPages(tx, businessId),
    ]);
    return { jobs, urls, pages };
  });
}
