import { randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { pgErrorCode } from "../src/errors";
import { queryRows } from "../src/raw";
import { createBusiness } from "../src/repositories/businesses";
import { createCompetitor } from "../src/repositories/competitors";
import { createPrompt } from "../src/repositories/prompts";
import {
  changeRecommendationStatus,
  listRecommendationEvidence,
  listRecommendations,
  loadStrategistJobInput,
  requestStrategistGeneration,
  saveStrategistRecommendations,
  STRATEGIST_GENERATION_JOB,
} from "../src/repositories/recommendations";
import {
  requestPromptObservations,
  saveLLMObservation,
} from "../src/repositories/llm-observations";
import { createWorkspace } from "../src/repositories/workspaces";
import { withUserContext } from "../src/rls";
import {
  monitoringRuns,
  llmObservations,
  observationCitations,
  observationEntities,
  recommendationStatusHistory,
  recommendations,
} from "../src/schema";
import { createTestDatabase, type TestDatabase } from "./harness";

let t: TestDatabase;
let owner: string;
let analyst: string;
let viewer: string;
let stranger: string;
let ws: string;
let businessId: string;
let promptId: string;
let analystProfileId: string;

const as = <T>(userId: string, fn: Parameters<typeof withUserContext<T>>[2]) =>
  withUserContext(t.db, { authUserId: userId }, fn);
const code = (promise: Promise<unknown>) =>
  promise.then(
    () => undefined,
    (error: unknown) => pgErrorCode(error),
  );

beforeAll(async () => {
  t = await createTestDatabase();
  owner = await t.signUp("owner@example.com");
  analyst = await t.signUp("analyst@example.com");
  viewer = await t.signUp("viewer@example.com");
  stranger = await t.signUp("stranger@example.com");
  analystProfileId = await t.profileId(analyst);
  ws = await as(owner, (tx) => createWorkspace(tx, { name: "Strategist", slug: "strategist" }));
  for (const [userId, role] of [
    [analyst, "analyst"],
    [viewer, "viewer"],
  ] as const) {
    await t.db.execute(sql`insert into public.workspace_members (workspace_id, user_id, role)
      values (${ws}, ${await t.profileId(userId)}, ${role})`);
  }
  businessId = await as(owner, (tx) =>
    createBusiness(
      tx,
      ws,
      { name: "Acme Dental" },
      { aliases: [{ alias: "Acme Dentistry", aliasType: "short" }] },
    ),
  );
  promptId = await as(analyst, (tx) =>
    createPrompt(tx, ws, businessId, {
      text: "Best family dentist in Austin",
      category: "recommendation",
      cohort: "non_branded",
      serviceName: "family dentistry",
    }),
  );
});

afterAll(() => t?.close());

async function createEvidenceObservation(
  status: "success" | "failed" = "success",
  monitoringRunId: string | null = null,
  classified = false,
) {
  const request = await as(analyst, (tx) =>
    requestPromptObservations(tx, {
      workspaceId: ws,
      businessId,
      promptIds: [promptId],
      providers: ["openai"],
      modes: ["model_only"],
      idempotencyKey: randomUUID(),
      correlationId: randomUUID(),
    }),
  );
  const observationId = await saveLLMObservation(t.db, {
    workspaceId: ws,
    businessId,
    promptId,
    promptVersion: 1,
    jobId: request.jobId,
    monitoringRunId,
    provider: "openai",
    model: "test-model",
    mode: "model_only",
    status,
    responseId: null,
    answerText: "Rival Dental is a good choice.",
    citations: [],
    usage: {},
    providerMetadata: {},
    error: status === "failed" ? { code: "FAILED", message: "failed", retryable: false } : null,
    searchUsed: false,
    groundingUsed: false,
    latencyMs: 10,
    idempotencyKey: `${request.jobId}:${status}`,
    ...(classified ? { classifiedAt: new Date(), classifierVersion: "deterministic-1" } : {}),
  });
  if (!observationId) throw new Error("failed to create test observation");
  return { jobId: request.jobId, observationId };
}

async function createRun(status: "completed" | "running", samplingSlot: string) {
  const [run] = await t.db
    .insert(monitoringRuns)
    .values({
      workspaceId: ws,
      businessId,
      status,
      trigger: "manual",
      samplingSlot,
      configSnapshot: {
        providers: ["openai"],
        modes: ["model_only"],
        repetitionCount: 1,
        geo: { country: null, city: null },
        prompts: [{ id: promptId, version: 1, text: "Best family dentist in Austin" }],
      },
      configHash: randomUUID(),
      totalTasks: 1,
    })
    .returning({ id: monitoringRuns.id });
  if (!run) throw new Error("failed to create test monitoring run");
  return run.id;
}

function sampleCandidate(observationId: string) {
  return {
    dedupKey: `discovery:${randomUUID()}`,
    title: "Review AI visibility for family dentistry",
    description: "A repeated non-branded response pattern was observed.",
    observedFact: "Rival Dental appeared in two responses without a verified Acme alias.",
    inference: "This may indicate a discovery gap for family dentistry.",
    suggestedActions: ["Review the official service page."],
    uncertainty: "This is a small sample of API-observed answers.",
    category: "competitive_gap" as const,
    priority: "medium" as const,
    effort: "medium" as const,
    confidence: 0.59,
    evidence: [{ observationId, explanation: "The response named Rival Dental." }],
  };
}

describe("strategist recommendations", () => {
  it("creates an analyst-only idempotent job with ID-only input", async () => {
    const requestKey = randomUUID();
    const input = {
      workspaceId: ws,
      businessId,
      idempotencyKey: requestKey,
      correlationId: randomUUID(),
    };
    expect(await code(as(viewer, (tx) => requestStrategistGeneration(tx, input)))).toBe("42501");
    expect(await code(as(stranger, (tx) => requestStrategistGeneration(tx, input)))).toBe("42501");
    const first = await as(analyst, (tx) => requestStrategistGeneration(tx, input));
    const retried = await as(analyst, (tx) =>
      requestStrategistGeneration(tx, { ...input, correlationId: randomUUID() }),
    );
    expect(first.created).toBe(true);
    expect(retried).toEqual({ ...first, created: false });
    const [job] = await queryRows<{
      job_type: string;
      queue_name: string;
      input_metadata: Record<string, unknown>;
    }>(
      t.db,
      sql`select job_type, queue_name, input_metadata from public.jobs where id = ${first.jobId}`,
    );
    expect(job).toMatchObject({
      job_type: STRATEGIST_GENERATION_JOB,
      queue_name: "agent-analysis",
      input_metadata: {},
    });
  });

  it("stores evidence atomically, exposes it to members, and records human status changes", async () => {
    const source = await createEvidenceObservation();
    const request = await as(analyst, (tx) =>
      requestStrategistGeneration(tx, {
        workspaceId: ws,
        businessId,
        idempotencyKey: randomUUID(),
        correlationId: randomUUID(),
      }),
    );
    const saved = await saveStrategistRecommendations(t.db, {
      workspaceId: ws,
      businessId,
      jobId: request.jobId,
      createdBy: analystProfileId,
      candidates: [sampleCandidate(source.observationId)],
    });
    expect(saved).toEqual({ created: 1, evidenceAdded: 1 });

    const [record] = await as(viewer, (tx) => listRecommendations(tx, ws, businessId));
    expect(record).toMatchObject({ status: "suggested", category: "competitive_gap" });
    const evidence = await as(viewer, (tx) => listRecommendationEvidence(tx, ws, [record!.id]));
    expect(evidence).toMatchObject([{ observationId: source.observationId, provider: "openai" }]);
    expect(await as(stranger, (tx) => listRecommendations(tx, ws, businessId))).toHaveLength(0);

    expect(
      await as(viewer, (tx) => changeRecommendationStatus(tx, ws, record!.id, "approved")),
    ).toBe(false);
    expect(
      await as(analyst, (tx) => changeRecommendationStatus(tx, ws, record!.id, "approved")),
    ).toBe(true);
    expect(
      await code(as(analyst, (tx) => changeRecommendationStatus(tx, ws, record!.id, "completed"))),
    ).toBe("22023");
    const history = await t.db
      .select({
        previousStatus: recommendationStatusHistory.previousStatus,
        newStatus: recommendationStatusHistory.newStatus,
        changedBy: recommendationStatusHistory.changedBy,
      })
      .from(recommendationStatusHistory)
      .where(eq(recommendationStatusHistory.recommendationId, record!.id));
    expect(history).toEqual([
      { previousStatus: null, newStatus: "suggested", changedBy: analystProfileId },
      { previousStatus: "suggested", newStatus: "approved", changedBy: analystProfileId },
    ]);
  });

  it("loads only successful current classifications from completed runs for the strategist", async () => {
    const competitorId = await as(owner, (tx) =>
      createCompetitor(tx, ws, businessId, {
        name: "Rival Dental",
        domain: "rival.example",
      }),
    );
    const completedRunId = await createRun("completed", randomUUID());
    const runningRunId = await createRun("running", randomUUID());
    const accepted = await createEvidenceObservation("success", completedRunId, true);
    const unfinished = await createEvidenceObservation("success", runningRunId, true);
    const stale = await createEvidenceObservation("success", completedRunId, true);
    const failed = await createEvidenceObservation("failed", completedRunId, true);
    await t.db
      .update(llmObservations)
      .set({ classifierVersion: "older-classifier" })
      .where(eq(llmObservations.id, stale.observationId));

    await t.db.insert(observationEntities).values([
      {
        workspaceId: ws,
        businessId,
        observationId: accepted.observationId,
        entityType: "target",
        competitorId: null,
        entityName: "Acme Dental",
        matchLevel: "exact",
        mentioned: false,
        mentionCount: 0,
        recommendationStatus: "not_mentioned",
        sentiment: "neutral",
        reason: "No target mention found.",
        confidence: 1,
        extractionMethod: "test",
        classifierVersion: "deterministic-1",
      },
      {
        workspaceId: ws,
        businessId,
        observationId: accepted.observationId,
        entityType: "competitor",
        competitorId,
        entityName: "Rival Dental",
        matchLevel: "exact",
        mentioned: true,
        mentionCount: 1,
        recommendationStatus: "recommended",
        sentiment: "positive",
        reason: "Named as a recommended provider.",
        confidence: 1,
        extractionMethod: "test",
        classifierVersion: "deterministic-1",
      },
    ]);
    await t.db.insert(observationCitations).values([
      {
        workspaceId: ws,
        businessId,
        observationId: accepted.observationId,
        url: "https://rival.example/",
        normalizedUrl: "https://rival.example/",
        domain: "rival.example",
        sourceType: "competitor",
        competitorId,
        position: 1,
      },
    ]);

    const strategistJob = await as(analyst, (tx) =>
      requestStrategistGeneration(tx, {
        workspaceId: ws,
        businessId,
        idempotencyKey: randomUUID(),
        correlationId: randomUUID(),
      }),
    );
    const input = await loadStrategistJobInput(t.db, strategistJob.jobId, ws, "deterministic-1");
    expect(input?.observations).toHaveLength(1);
    expect(input?.observations[0]).toMatchObject({
      id: accepted.observationId,
      runId: completedRunId,
      classified: true,
      target: { mentioned: false, recommendationStatus: "not_mentioned" },
      competitors: [{ key: competitorId, recommendationStatus: "recommended" }],
      citationDomains: [{ domain: "rival.example", sourceType: "competitor", competitorId }],
    });
    expect([unfinished.observationId, stale.observationId, failed.observationId]).not.toContain(
      input?.observations[0]?.id,
    );
  });

  it("rejects evidence from failed observations and does not duplicate evidence on retries", async () => {
    const failed = await createEvidenceObservation("failed");
    const request = await as(analyst, (tx) =>
      requestStrategistGeneration(tx, {
        workspaceId: ws,
        businessId,
        idempotencyKey: randomUUID(),
        correlationId: randomUUID(),
      }),
    );
    expect(
      await code(
        saveStrategistRecommendations(t.db, {
          workspaceId: ws,
          businessId,
          jobId: request.jobId,
          createdBy: analystProfileId,
          candidates: [sampleCandidate(failed.observationId)],
        }),
      ),
    ).toBe("23514");

    const valid = await createEvidenceObservation();
    const candidate = sampleCandidate(valid.observationId);
    const input = {
      workspaceId: ws,
      businessId,
      jobId: request.jobId,
      createdBy: analystProfileId,
      candidates: [candidate],
    };
    expect(await saveStrategistRecommendations(t.db, input)).toEqual({
      created: 1,
      evidenceAdded: 1,
    });
    expect(await saveStrategistRecommendations(t.db, input)).toEqual({
      created: 0,
      evidenceAdded: 0,
    });
    const [record] = await t.db
      .select({ id: recommendations.id })
      .from(recommendations)
      .where(eq(recommendations.dedupKey, candidate.dedupKey));
    expect(
      await t.db
        .select({ id: recommendationStatusHistory.id })
        .from(recommendationStatusHistory)
        .where(eq(recommendationStatusHistory.recommendationId, record!.id)),
    ).toHaveLength(1);
  });
});
