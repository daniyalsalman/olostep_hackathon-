import { and, desc, eq, inArray, lte, sql } from "drizzle-orm";
import type { StrategistStatus } from "@avp/shared";
import type { Database } from "../client";
import { queryRows } from "../raw";
import {
  brandAliases,
  businesses,
  businessIdentifiers,
  businessProducts,
  businessServices,
  competitors,
  jobs,
  llmObservations,
  prompts,
  recommendationEvidence,
  recommendations,
} from "../schema";

export const STRATEGIST_GENERATION_JOB = "strategist_generation";

export async function requestStrategistGeneration(
  tx: Database,
  input: {
    workspaceId: string;
    businessId: string;
    idempotencyKey: string;
    correlationId: string;
  },
) {
  const [row] = await queryRows<{ job_id: string; created: boolean }>(
    tx,
    sql`select * from app.request_strategist_generation(
      ${input.workspaceId}, ${input.businessId}, ${input.idempotencyKey}, ${input.correlationId}
    )`,
  );
  if (!row) throw new Error("request_strategist_generation returned no row");
  return { jobId: row.job_id, created: row.created };
}

export async function loadStrategistJobInput(db: Database, jobId: string, workspaceId: string) {
  const [job] = await db
    .select({
      id: jobs.id,
      businessId: jobs.businessId,
      status: jobs.status,
      initiatedBy: jobs.initiatedBy,
    })
    .from(jobs)
    .where(
      and(
        eq(jobs.id, jobId),
        eq(jobs.workspaceId, workspaceId),
        eq(jobs.jobType, STRATEGIST_GENERATION_JOB),
      ),
    );
  if (!job?.businessId) return null;

  const [business] = await db
    .select({
      id: businesses.id,
      name: businesses.name,
      website: businesses.website,
      category: businesses.category,
      deletedAt: businesses.deletedAt,
    })
    .from(businesses)
    .where(and(eq(businesses.id, job.businessId), eq(businesses.workspaceId, workspaceId)));
  if (!business || business.deletedAt) return null;

  const [aliases, identifiers, services, products, approvedCompetitors, observations] =
    await Promise.all([
      db
        .select({ alias: brandAliases.alias, verified: brandAliases.verified })
        .from(brandAliases)
        .where(
          and(eq(brandAliases.workspaceId, workspaceId), eq(brandAliases.businessId, business.id)),
        ),
      db
        .select({
          identifierType: businessIdentifiers.identifierType,
          identifierValue: businessIdentifiers.identifierValue,
          verified: businessIdentifiers.verified,
        })
        .from(businessIdentifiers)
        .where(
          and(
            eq(businessIdentifiers.workspaceId, workspaceId),
            eq(businessIdentifiers.businessId, business.id),
          ),
        ),
      db
        .select({ name: businessServices.name, description: businessServices.description })
        .from(businessServices)
        .where(
          and(
            eq(businessServices.workspaceId, workspaceId),
            eq(businessServices.businessId, business.id),
          ),
        ),
      db
        .select({ name: businessProducts.name, description: businessProducts.description })
        .from(businessProducts)
        .where(
          and(
            eq(businessProducts.workspaceId, workspaceId),
            eq(businessProducts.businessId, business.id),
          ),
        ),
      db
        .select({
          id: competitors.id,
          name: competitors.name,
          aliases: competitors.aliases,
          domain: competitors.domain,
        })
        .from(competitors)
        .where(
          and(
            eq(competitors.workspaceId, workspaceId),
            eq(competitors.businessId, business.id),
            eq(competitors.status, "approved"),
          ),
        ),
      db
        .select({
          id: llmObservations.id,
          jobId: llmObservations.jobId,
          promptId: llmObservations.promptId,
          promptVersion: llmObservations.promptVersion,
          provider: llmObservations.provider,
          model: llmObservations.model,
          mode: llmObservations.mode,
          answerText: llmObservations.answerText,
          citations: llmObservations.citations,
          searchUsed: llmObservations.searchUsed,
          groundingUsed: llmObservations.groundingUsed,
          observedAt: llmObservations.observedAt,
          promptText: prompts.text,
          promptCategory: prompts.category,
          promptServiceName: prompts.serviceName,
          promptCohort: prompts.cohort,
          currentPromptVersion: prompts.promptVersion,
        })
        .from(llmObservations)
        .innerJoin(
          prompts,
          and(
            eq(prompts.id, llmObservations.promptId),
            eq(prompts.workspaceId, llmObservations.workspaceId),
            eq(prompts.businessId, llmObservations.businessId),
          ),
        )
        .where(
          and(
            eq(llmObservations.workspaceId, workspaceId),
            eq(llmObservations.businessId, business.id),
            eq(llmObservations.status, "success"),
            eq(prompts.status, "approved"),
            eq(prompts.cohort, "non_branded"),
            eq(prompts.promptVersion, llmObservations.promptVersion),
          ),
        )
        .orderBy(desc(llmObservations.observedAt))
        .limit(500),
    ]);

  const verifiedAliases = [
    business.name,
    ...aliases.filter((item) => item.verified).map((item) => item.alias),
  ];
  const verifiedDomains = identifiers
    .filter((item) => item.verified && item.identifierType === "domain")
    .map((item) => item.identifierValue);
  return {
    job: { id: job.id, status: job.status, initiatedBy: job.initiatedBy },
    business: {
      id: business.id,
      name: business.name,
      website: business.website,
      category: business.category,
    },
    verifiedAliases,
    verifiedDomains,
    services,
    products,
    competitors: approvedCompetitors,
    observations,
  };
}

export type StrategistInput = NonNullable<Awaited<ReturnType<typeof loadStrategistJobInput>>>;

export async function saveStrategistRecommendations(
  db: Database,
  input: {
    workspaceId: string;
    businessId: string;
    jobId: string;
    createdBy: string | null;
    candidates: Array<{
      dedupKey: string;
      title: string;
      description: string;
      observedFact: string;
      inference: string;
      suggestedActions: string[];
      uncertainty: string;
      category: (typeof recommendations.$inferInsert)["category"];
      priority: (typeof recommendations.$inferInsert)["priority"];
      effort: (typeof recommendations.$inferInsert)["effort"];
      confidence: number;
      evidence: Array<{ observationId: string; explanation: string }>;
    }>;
  },
) {
  return db.transaction(async (tx) => {
    let created = 0;
    let updatedEvidence = 0;
    for (const candidate of input.candidates) {
      if (candidate.evidence.length === 0) throw new Error("recommendation evidence is required");
      const [inserted] = await tx
        .insert(recommendations)
        .values({
          workspaceId: input.workspaceId,
          businessId: input.businessId,
          generationJobId: input.jobId,
          createdBy: input.createdBy,
          dedupKey: candidate.dedupKey,
          title: candidate.title,
          description: candidate.description,
          observedFact: candidate.observedFact,
          inference: candidate.inference,
          suggestedActions: candidate.suggestedActions,
          uncertainty: candidate.uncertainty,
          category: candidate.category,
          priority: candidate.priority,
          effort: candidate.effort,
          confidence: candidate.confidence,
          agentVersion: "strategist-v1",
        })
        .onConflictDoNothing({ target: [recommendations.businessId, recommendations.dedupKey] })
        .returning({ id: recommendations.id });
      const [recommendation] = inserted
        ? [inserted]
        : await tx
            .select({ id: recommendations.id })
            .from(recommendations)
            .where(
              and(
                eq(recommendations.workspaceId, input.workspaceId),
                eq(recommendations.businessId, input.businessId),
                eq(recommendations.dedupKey, candidate.dedupKey),
              ),
            );
      if (!recommendation) throw new Error("recommendation insert could not be resolved");
      if (inserted) created++;
      const added = await tx
        .insert(recommendationEvidence)
        .values(
          candidate.evidence.map((item) => ({
            workspaceId: input.workspaceId,
            businessId: input.businessId,
            recommendationId: recommendation.id,
            observationId: item.observationId,
            explanation: item.explanation,
          })),
        )
        .onConflictDoNothing({
          target: [recommendationEvidence.recommendationId, recommendationEvidence.observationId],
        })
        .returning({ id: recommendationEvidence.id });
      updatedEvidence += added.length;
    }
    return { created, evidenceAdded: updatedEvidence };
  });
}

export function listRecommendations(db: Database, workspaceId: string, businessId: string) {
  return db
    .select()
    .from(recommendations)
    .where(
      and(eq(recommendations.workspaceId, workspaceId), eq(recommendations.businessId, businessId)),
    )
    .orderBy(desc(recommendations.createdAt))
    .limit(50);
}

export async function listRecommendationEvidence(
  db: Database,
  workspaceId: string,
  recommendationIds: string[],
) {
  if (recommendationIds.length === 0) return [];
  const ranked = db
    .select({
      id: recommendationEvidence.id,
      recommendationId: recommendationEvidence.recommendationId,
      observationId: sql<string>`${llmObservations.id}`.as("observation_id"),
      explanation: recommendationEvidence.explanation,
      answerText: llmObservations.answerText,
      provider: llmObservations.provider,
      model: llmObservations.model,
      mode: llmObservations.mode,
      observedAt: llmObservations.observedAt,
      promptText: prompts.text,
      rank: sql<number>`row_number() over (
        partition by ${recommendationEvidence.recommendationId}
        order by ${llmObservations.observedAt} desc
      )`.as("rank"),
    })
    .from(recommendationEvidence)
    .innerJoin(llmObservations, eq(llmObservations.id, recommendationEvidence.observationId))
    .innerJoin(prompts, eq(prompts.id, llmObservations.promptId))
    .where(
      and(
        eq(recommendationEvidence.workspaceId, workspaceId),
        inArray(recommendationEvidence.recommendationId, recommendationIds),
      ),
    )
    .orderBy(desc(llmObservations.observedAt))
    .as("ranked_evidence");
  return db
    .select({
      id: ranked.id,
      recommendationId: ranked.recommendationId,
      observationId: ranked.observationId,
      explanation: ranked.explanation,
      answerText: ranked.answerText,
      provider: ranked.provider,
      model: ranked.model,
      mode: ranked.mode,
      observedAt: ranked.observedAt,
      promptText: ranked.promptText,
    })
    .from(ranked)
    .where(lte(ranked.rank, 6))
    .orderBy(desc(ranked.observedAt));
}

export function listStrategistJobs(db: Database, workspaceId: string, businessId: string) {
  return db
    .select({
      id: jobs.id,
      status: jobs.status,
      progress: jobs.progress,
      attempts: jobs.attempts,
      error: jobs.error,
      outputMetadata: jobs.outputMetadata,
      createdAt: jobs.createdAt,
      completedAt: jobs.completedAt,
    })
    .from(jobs)
    .where(
      and(
        eq(jobs.workspaceId, workspaceId),
        eq(jobs.businessId, businessId),
        eq(jobs.jobType, STRATEGIST_GENERATION_JOB),
      ),
    )
    .orderBy(desc(jobs.createdAt))
    .limit(10);
}

export async function changeRecommendationStatus(
  db: Database,
  workspaceId: string,
  recommendationId: string,
  status: StrategistStatus,
) {
  const rows = await db
    .update(recommendations)
    .set({ status })
    .where(
      and(eq(recommendations.id, recommendationId), eq(recommendations.workspaceId, workspaceId)),
    )
    .returning({ id: recommendations.id });
  return rows.length > 0;
}
