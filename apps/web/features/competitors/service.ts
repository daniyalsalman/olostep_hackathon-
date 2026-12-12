import { assertCan } from "@avp/auth";
import {
  createCompetitor,
  deleteCompetitor,
  getBusinessProfile,
  getCompetitor,
  listCompetitorObservations,
  listCompetitors,
  listDiscoveryJobs,
  PG_UNIQUE_VIOLATION,
  pgErrorCode,
  requestCompetitorDiscovery,
  updateCompetitor,
  withUserContext,
  type Database,
} from "@avp/database";
import type { Enqueue } from "@avp/queue";
import { domainOf } from "@avp/shared";
import { ApiError, type CreateCompetitorInput, type UpdateCompetitorInput } from "@avp/validation";
import { randomUUID } from "node:crypto";
import { requireMembership, type RequestContext } from "../workspaces/service";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const notFound = () => new ApiError("RESOURCE_NOT_FOUND", "The requested resource was not found.");

function mapError(err: unknown): unknown {
  if (pgErrorCode(err) === PG_UNIQUE_VIOLATION) {
    return new ApiError("CONFLICT", "A competitor with this name or domain already exists.");
  }
  return err;
}

async function requireBusiness(tx: Database, workspaceId: string, businessId: string) {
  if (!UUID_RE.test(businessId)) throw notFound();
  if (!(await getBusinessProfile(tx, workspaceId, businessId))) throw notFound();
}

/** Competitors with their discovery evidence, plus recent discovery jobs. */
export function getBusinessCompetitors(
  ctx: RequestContext,
  workspaceId: string,
  businessId: string,
) {
  return withUserContext(ctx.db, ctx, async (tx) => {
    assertCan(await requireMembership(tx, workspaceId), "competitors:read");
    await requireBusiness(tx, workspaceId, businessId);
    const [competitors, jobs] = await Promise.all([
      listCompetitors(tx, businessId),
      listDiscoveryJobs(tx, businessId),
    ]);
    const observations = await listCompetitorObservations(
      tx,
      competitors.map((c) => c.id),
    );
    return {
      competitors: competitors.map((c) => ({
        ...c,
        evidence: observations
          .filter((o) => o.competitorId === c.id)
          .slice(0, 10)
          .map(({ competitorId: _c, ...o }) => o),
      })),
      jobs,
    };
  });
}

export async function addCompetitor(
  ctx: RequestContext,
  workspaceId: string,
  businessId: string,
  input: CreateCompetitorInput,
) {
  try {
    return await withUserContext(ctx.db, ctx, async (tx) => {
      assertCan(await requireMembership(tx, workspaceId), "competitors:manage");
      await requireBusiness(tx, workspaceId, businessId);
      const id = await createCompetitor(tx, workspaceId, businessId, {
        ...input,
        website: input.website ?? null,
        domain: domainOf(input.website),
        status: "approved",
      });
      return getCompetitor(tx, workspaceId, id);
    });
  } catch (err) {
    throw mapError(err);
  }
}

export async function editCompetitor(
  ctx: RequestContext,
  workspaceId: string,
  competitorId: string,
  input: UpdateCompetitorInput,
) {
  try {
    return await withUserContext(ctx.db, ctx, async (tx) => {
      assertCan(await requireMembership(tx, workspaceId), "competitors:manage");
      if (!UUID_RE.test(competitorId)) throw notFound();
      const fields = Object.fromEntries(
        Object.entries(input).filter(([, v]) => v !== undefined),
      ) as UpdateCompetitorInput & { domain?: string | null };
      if (input.website !== undefined) fields.domain = domainOf(input.website);
      if (!(await updateCompetitor(tx, workspaceId, competitorId, fields))) throw notFound();
      return getCompetitor(tx, workspaceId, competitorId);
    });
  } catch (err) {
    throw mapError(err);
  }
}

export function removeCompetitor(ctx: RequestContext, workspaceId: string, competitorId: string) {
  return withUserContext(ctx.db, ctx, async (tx) => {
    assertCan(await requireMembership(tx, workspaceId), "competitors:manage");
    if (!UUID_RE.test(competitorId)) throw notFound();
    if (!(await deleteCompetitor(tx, workspaceId, competitorId))) throw notFound();
  });
}

/** Starts competitor discovery: job row first (idempotent), then enqueue by job id. */
export async function startCompetitorDiscovery(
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
    assertCan(await requireMembership(tx, workspaceId), "competitors:manage");
    await requireBusiness(tx, workspaceId, businessId);
    try {
      return await requestCompetitorDiscovery(tx, workspaceId, businessId, correlationId);
    } catch (err) {
      if (pgErrorCode(err) === "P0002") throw notFound();
      throw err;
    }
  });
  await enqueue("external-research", {
    jobId,
    workspaceId,
    correlationId,
    requestedAt: new Date().toISOString(),
  });
  return { jobId, created };
}
