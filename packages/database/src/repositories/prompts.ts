import { and, desc, eq, inArray, sql } from "drizzle-orm";
import type { Database } from "../client";
import {
  brandAliases,
  businesses,
  businessLocations,
  businessProducts,
  businessServices,
  competitors,
  jobs,
  prompts,
  type PromptPriorityFactors,
} from "../schema";
import { listBusinessJobs, requestBusinessJob } from "./jobs";

export const PROMPT_GENERATION_JOB = "prompt_generation";

type PromptInsert = typeof prompts.$inferInsert;
export type PromptStatus = NonNullable<PromptInsert["status"]>;

export interface PromptFields {
  text: string;
  category: PromptInsert["category"];
  cohort: PromptInsert["cohort"];
  intent?: string | null;
  language?: string;
  country?: string | null;
  location?: string | null;
  serviceName?: string | null;
  priority?: number;
  status?: PromptStatus;
}

const promptColumns = {
  id: prompts.id,
  text: prompts.text,
  category: prompts.category,
  intent: prompts.intent,
  cohort: prompts.cohort,
  language: prompts.language,
  country: prompts.country,
  location: prompts.location,
  serviceName: prompts.serviceName,
  priority: prompts.priority,
  priorityFactors: prompts.priorityFactors,
  status: prompts.status,
  generationMethod: prompts.generationMethod,
  promptVersion: prompts.promptVersion,
  approvedAt: prompts.approvedAt,
  createdAt: prompts.createdAt,
  updatedAt: prompts.updatedAt,
};

// ---------------------------------------------------------------------------------------------
// Member-facing (call inside withUserContext; RLS: members read, analysts and above write)
// ---------------------------------------------------------------------------------------------

export function listPrompts(tx: Database, businessId: string, status?: PromptStatus) {
  return tx
    .select(promptColumns)
    .from(prompts)
    .where(and(eq(prompts.businessId, businessId), status ? eq(prompts.status, status) : undefined))
    .orderBy(desc(prompts.priority), prompts.text);
}

export async function getPrompt(tx: Database, workspaceId: string, promptId: string) {
  const [row] = await tx
    .select({ ...promptColumns, businessId: prompts.businessId })
    .from(prompts)
    .where(and(eq(prompts.id, promptId), eq(prompts.workspaceId, workspaceId)));
  return row ?? null;
}

/** Adds a manual prompt (approved immediately unless a status is given). 23505 on duplicates. */
export async function createPrompt(
  tx: Database,
  workspaceId: string,
  businessId: string,
  fields: PromptFields,
) {
  const [row] = await tx
    .insert(prompts)
    .values({
      status: "approved",
      ...fields,
      workspaceId,
      businessId,
      generationMethod: "manual",
      createdBy: sql`app.current_user_id()`,
    })
    .returning({ id: prompts.id });
  if (!row) throw new Error("prompt insert returned no row");
  return row.id;
}

export async function updatePrompt(
  tx: Database,
  workspaceId: string,
  promptId: string,
  fields: Partial<PromptFields>,
) {
  const scope = and(eq(prompts.id, promptId), eq(prompts.workspaceId, workspaceId));
  const rows =
    Object.keys(fields).length > 0
      ? await tx.update(prompts).set(fields).where(scope).returning({ id: prompts.id })
      : await tx.select({ id: prompts.id }).from(prompts).where(scope);
  return rows.length > 0;
}

/** Bulk status change for one business's prompts; returns the ids actually changed. */
export async function setPromptStatus(
  tx: Database,
  businessId: string,
  promptIds: string[],
  status: PromptStatus,
) {
  if (promptIds.length === 0) return [];
  const rows = await tx
    .update(prompts)
    .set({ status })
    .where(and(eq(prompts.businessId, businessId), inArray(prompts.id, promptIds)))
    .returning({ id: prompts.id });
  return rows.map((r) => r.id);
}

export async function deletePrompt(tx: Database, workspaceId: string, promptId: string) {
  const rows = await tx
    .delete(prompts)
    .where(and(eq(prompts.id, promptId), eq(prompts.workspaceId, workspaceId)))
    .returning({ id: prompts.id });
  return rows.length > 0;
}

/** Creates (or reuses an in-flight) generation job. Analysts and above; throws 42501 / P0002. */
export function requestPromptGeneration(
  tx: Database,
  workspaceId: string,
  businessId: string,
  correlationId: string,
) {
  return requestBusinessJob(tx, workspaceId, businessId, PROMPT_GENERATION_JOB, correlationId);
}

export function listPromptGenerationJobs(tx: Database, businessId: string, limit = 10) {
  return listBusinessJobs(tx, businessId, PROMPT_GENERATION_JOB, limit);
}

// ---------------------------------------------------------------------------------------------
// Worker-only (privileged connection; RLS bypassed, so every query is scoped explicitly)
// ---------------------------------------------------------------------------------------------

/** The generation inputs of Module 07: profile, offerings, geography, brand names, competitors. */
export async function loadPromptGenerationInput(db: Database, jobId: string, workspaceId: string) {
  const [job] = await db
    .select({ status: jobs.status, businessId: jobs.businessId })
    .from(jobs)
    .where(
      and(
        eq(jobs.id, jobId),
        eq(jobs.workspaceId, workspaceId),
        eq(jobs.jobType, PROMPT_GENERATION_JOB),
      ),
    );
  if (!job?.businessId) return null;
  const businessId = job.businessId;
  const [business] = await db
    .select({
      id: businesses.id,
      name: businesses.name,
      industry: businesses.industry,
      category: businesses.category,
      country: businesses.country,
      defaultLanguage: businesses.defaultLanguage,
      serviceAreas: businesses.serviceAreas,
      audience: businesses.audience,
      deletedAt: businesses.deletedAt,
    })
    .from(businesses)
    .where(and(eq(businesses.id, businessId), eq(businesses.workspaceId, workspaceId)));
  if (!business) return null;
  const [services, products, locations, aliases, rivals] = await Promise.all([
    db
      .select({ name: businessServices.name })
      .from(businessServices)
      .where(eq(businessServices.businessId, businessId)),
    db
      .select({ name: businessProducts.name })
      .from(businessProducts)
      .where(eq(businessProducts.businessId, businessId)),
    db
      .select({ city: businessLocations.city, country: businessLocations.country })
      .from(businessLocations)
      .where(eq(businessLocations.businessId, businessId)),
    db
      .select({ alias: brandAliases.alias })
      .from(brandAliases)
      .where(eq(brandAliases.businessId, businessId)),
    db
      .select({ name: competitors.name })
      .from(competitors)
      .where(and(eq(competitors.businessId, businessId), eq(competitors.status, "approved"))),
  ]);
  return {
    jobId,
    jobStatus: job.status,
    workspaceId,
    business,
    services: services.map((s) => s.name),
    products: products.map((p) => p.name),
    cities: [...new Set(locations.flatMap((l) => (l.city ? [l.city] : [])))],
    aliases: aliases.map((a) => a.alias),
    competitors: rivals.map((c) => c.name),
  };
}

export type PromptGenerationInput = NonNullable<
  Awaited<ReturnType<typeof loadPromptGenerationInput>>
>;

export interface GeneratedPrompt {
  text: string;
  category: PromptInsert["category"];
  cohort: PromptInsert["cohort"];
  intent: string;
  language: string;
  country: string | null;
  location: string | null;
  serviceName: string | null;
  priority: number;
  priorityFactors: PromptPriorityFactors;
}

/** Inserts generated prompts as drafts; existing prompts (any status, same text) are kept. */
export async function addGeneratedPrompts(
  db: Database,
  target: { workspaceId: string; businessId: string; jobId: string },
  items: GeneratedPrompt[],
  method: "template" | "llm",
) {
  if (items.length === 0) return 0;
  const inserted = await db
    .insert(prompts)
    .values(
      items.map((p) => ({
        ...p,
        workspaceId: target.workspaceId,
        businessId: target.businessId,
        status: "draft" as const,
        generationMethod: method,
        generationJobId: target.jobId,
      })),
    )
    .onConflictDoNothing()
    .returning({ id: prompts.id });
  return inserted.length;
}
