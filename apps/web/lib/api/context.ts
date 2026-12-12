import "server-only";
import { ApiError } from "@avp/validation";
import { getDb } from "../db";
import { getAuthUserId } from "../supabase/server";
import type { RequestContext } from "@/features/workspaces/service";

/** Resolves the authenticated request context or throws UNAUTHENTICATED. */
export async function requireContext(): Promise<RequestContext> {
  const authUserId = await getAuthUserId();
  if (!authUserId) throw new ApiError("UNAUTHENTICATED", "Sign in to continue.");
  return { db: getDb(), authUserId };
}
