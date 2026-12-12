import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createBusiness } from "../src/repositories/businesses";
import {
  correctObservationEntity,
  listObservationCitations,
  listObservationEntities,
  listObservationsToClassify,
  loadClassificationContext,
  saveObservationClassification,
  type EntityClassification,
} from "../src/repositories/classification";
import { createCompetitor } from "../src/repositories/competitors";
import { requestBusinessJob } from "../src/repositories/jobs";
import { saveLLMObservation } from "../src/repositories/llm-observations";
import { createPrompt } from "../src/repositories/prompts";
import { createWorkspace } from "../src/repositories/workspaces";
import { withUserContext } from "../src/rls";
import { createTestDatabase, type TestDatabase } from "./harness";

let t: TestDatabase;
let owner: string;
let viewer: string;
let stranger: string;
let ws: string;
let biz: string;
let obsId: string;
const as = <T>(id: string, fn: Parameters<typeof withUserContext<T>>[2]) =>
  withUserContext(t.db, { authUserId: id }, fn);

const target = (status: EntityClassification["recommendationStatus"]): EntityClassification => ({
  entityType: "target",
  competitorId: null,
  entityName: "Acme Dental",
  matchLevel: "exact",
  mentioned: status !== "not_mentioned",
  mentionCount: 1,
  recommendationStatus: status,
  sentiment: "positive",
  listPosition: 1,
  excerpt: "1. Acme Dental is the best",
  reason: "rule",
  confidence: 0.8,
});

beforeAll(async () => {
  t = await createTestDatabase();
  owner = await t.signUp("owner@example.com");
  viewer = await t.signUp("viewer@example.com");
  stranger = await t.signUp("stranger@example.com");
  ws = await as(owner, (tx) => createWorkspace(tx, { name: "Acme", slug: "acme" }));
  await t.db.execute(
    sql`insert into public.workspace_members (workspace_id, user_id, role) values (${ws}, ${await t.profileId(viewer)}, 'viewer')`,
  );
  biz = await as(owner, (tx) =>
    createBusiness(
      tx,
      ws,
      { name: "Acme Dental", website: "https://acme.example" },
      {
        aliases: [{ alias: "Acme", aliasType: "short" }],
      },
    ),
  );
  await as(owner, (tx) =>
    createCompetitor(tx, ws, biz, { name: "Smile Co", domain: "smile.example" }),
  );
  const prompt = await as(owner, (tx) =>
    createPrompt(tx, ws, biz, {
      text: "Best dentist",
      category: "discovery",
      cohort: "non_branded",
    }),
  );
  const { jobId } = await as(owner, (tx) =>
    requestBusinessJob(tx, ws, biz, "business_research", randomUUID()),
  );
  obsId = (await saveLLMObservation(t.db, {
    workspaceId: ws,
    businessId: biz,
    promptId: prompt,
    promptVersion: 1,
    jobId,
    provider: "openai",
    model: "m",
    mode: "model_only",
    status: "success",
    answerText: "1. Acme Dental is the best",
    latencyMs: 1,
    idempotencyKey: randomUUID(),
  }))!;
});
afterAll(() => t.close());

describe("classification storage", () => {
  it("loads identities including user aliases and approved competitors", async () => {
    const ctx = await loadClassificationContext(t.db, biz);
    expect(ctx?.target.aliases).toEqual([{ alias: "Acme", verified: true }]);
    expect(ctx?.competitors.map((c) => c.name)).toEqual(["Smile Co"]);
  });

  it("saves, reads under RLS, preserves human corrections on reprocess", async () => {
    expect(await listObservationsToClassify(t.db, { observationIds: [obsId] }, "v1")).toHaveLength(
      1,
    );
    const scope = { id: obsId, workspaceId: ws, businessId: biz };
    const citation = {
      url: "https://acme.example/",
      normalizedUrl: "https://acme.example",
      domain: "acme.example",
      title: null,
      sourceType: "business" as const,
      competitorId: null,
      position: 1,
    };
    await saveObservationClassification(t.db, scope, [target("recommended")], [citation], {
      method: "deterministic",
      version: "v1",
    });
    expect(await listObservationsToClassify(t.db, { observationIds: [obsId] }, "v1")).toHaveLength(
      0,
    );

    const [row] = await as(viewer, (tx) => listObservationEntities(tx, [obsId]));
    expect(row).toMatchObject({
      recommendationStatus: "recommended",
      extractionMethod: "deterministic",
    });
    expect(await as(viewer, (tx) => listObservationCitations(tx, [obsId]))).toHaveLength(1);
    expect(await as(stranger, (tx) => listObservationEntities(tx, [obsId]))).toHaveLength(0);

    expect(
      await as(viewer, (tx) =>
        correctObservationEntity(tx, ws, row!.id, { recommendationStatus: "shortlisted" }),
      ),
    ).toBe(false);
    expect(
      await as(owner, (tx) =>
        correctObservationEntity(tx, ws, row!.id, { recommendationStatus: "shortlisted" }),
      ),
    ).toBe(true);

    await saveObservationClassification(t.db, scope, [target("recommended")], [], {
      method: "deterministic",
      version: "v2",
    });
    const [after] = await as(viewer, (tx) => listObservationEntities(tx, [obsId]));
    expect(after).toMatchObject({ recommendationStatus: "shortlisted", extractionMethod: "human" });
    expect(after!.correctedAt).not.toBeNull();
  });
});
