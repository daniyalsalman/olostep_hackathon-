import { assertCan } from "@avp/auth";
import {
  createBusiness,
  getBusinessProfile,
  listBusinesses,
  listProfileVersions,
  PG_UNIQUE_VIOLATION,
  pgErrorCode,
  softDeleteBusiness,
  updateBusiness,
  withUserContext,
  type BusinessCollections,
} from "@avp/database";
import { ApiError, type CreateBusinessInput, type UpdateBusinessInput } from "@avp/validation";
import { requireMembership, type RequestContext } from "../workspaces/service";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const notFound = () => new ApiError("RESOURCE_NOT_FOUND", "The requested resource was not found.");
const COLLECTION_KEYS = ["locations", "services", "products", "aliases", "identifiers"] as const;

function split<T extends Record<string, unknown>>(input: T) {
  const fields: Record<string, unknown> = {};
  const collections: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(input)) {
    if ((COLLECTION_KEYS as readonly string[]).includes(k)) collections[k] = v;
    else if (v !== undefined) fields[k] = v;
  }
  return { fields, collections: collections as BusinessCollections };
}

function mapError(err: unknown): unknown {
  if (pgErrorCode(err) === PG_UNIQUE_VIOLATION) {
    return new ApiError("CONFLICT", "Duplicate alias, identifier or primary location.");
  }
  return err;
}

export function listWorkspaceBusinesses(ctx: RequestContext, workspaceId: string) {
  return withUserContext(ctx.db, ctx, async (tx) => {
    assertCan(await requireMembership(tx, workspaceId), "businesses:read");
    return listBusinesses(tx, workspaceId);
  });
}

export async function createWorkspaceBusiness(
  ctx: RequestContext,
  workspaceId: string,
  input: CreateBusinessInput,
) {
  try {
    return await withUserContext(ctx.db, ctx, async (tx) => {
      assertCan(await requireMembership(tx, workspaceId), "businesses:manage");
      const { fields, collections } = split(input);
      const id = await createBusiness(
        tx,
        workspaceId,
        fields as unknown as Parameters<typeof createBusiness>[2],
        collections,
      );
      return getBusinessProfile(tx, workspaceId, id);
    });
  } catch (err) {
    throw mapError(err);
  }
}

export function getWorkspaceBusiness(ctx: RequestContext, workspaceId: string, businessId: string) {
  return withUserContext(ctx.db, ctx, async (tx) => {
    assertCan(await requireMembership(tx, workspaceId), "businesses:read");
    if (!UUID_RE.test(businessId)) throw notFound();
    const profile = await getBusinessProfile(tx, workspaceId, businessId);
    if (!profile) throw notFound();
    return profile;
  });
}

export async function updateWorkspaceBusiness(
  ctx: RequestContext,
  workspaceId: string,
  businessId: string,
  input: UpdateBusinessInput,
) {
  try {
    return await withUserContext(ctx.db, ctx, async (tx) => {
      assertCan(await requireMembership(tx, workspaceId), "businesses:manage");
      if (!UUID_RE.test(businessId)) throw notFound();
      const { fields, collections } = split(input);
      if (!(await updateBusiness(tx, workspaceId, businessId, fields, collections)))
        throw notFound();
      return getBusinessProfile(tx, workspaceId, businessId);
    });
  } catch (err) {
    throw mapError(err);
  }
}

export function deleteWorkspaceBusiness(
  ctx: RequestContext,
  workspaceId: string,
  businessId: string,
) {
  return withUserContext(ctx.db, ctx, async (tx) => {
    assertCan(await requireMembership(tx, workspaceId), "businesses:manage");
    if (!UUID_RE.test(businessId) || !(await softDeleteBusiness(tx, workspaceId, businessId))) {
      throw notFound();
    }
    return { id: businessId, deleted: true as const };
  });
}

export function listBusinessVersions(ctx: RequestContext, workspaceId: string, businessId: string) {
  return withUserContext(ctx.db, ctx, async (tx) => {
    assertCan(await requireMembership(tx, workspaceId), "businesses:read");
    if (!UUID_RE.test(businessId) || !(await getBusinessProfile(tx, workspaceId, businessId))) {
      throw notFound();
    }
    return listProfileVersions(tx, businessId);
  });
}
