import {
  createCompetitor,
  createPrompt,
  requestBusinessJob,
  saveLLMObservation,
  saveObservationClassification,
  withUserContext,
} from "@avp/database";
import { createTestDatabase, type TestDatabase } from "@avp/database/testing";
import { ApiError, createBusinessSchema, visibilityQuerySchema } from "@avp/validation";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createWorkspaceBusiness } from "../businesses/service";
import { createWorkspaceForUser, type RequestContext } from "../workspaces/service";
import { getVisibility } from "./service";

let t: TestDatabase;
let owner: RequestContext;
let outsider: RequestContext;
let ws: string;
let biz: string;

beforeAll(async () => {
  t = await createTestDatabase();
  owner = { db: t.db, authUserId: await t.signUp("owner@example.com") };
  outsider = { db: t.db, authUserId: await t.signUp("outsider@example.com") };
  ws = (await createWorkspaceForUser(owner, { name: "Agency" })).id;
  biz = (await createWorkspaceBusiness(owner, ws, createBusinessSchema.parse({ name: "Acme" })))!
    .id;
  const as = <T>(fn: Parameters<typeof withUserContext<T>>[2]) => withUserContext(t.db, owner, fn);
  const rival = await as((tx) => createCompetitor(tx, ws, biz, { name: "Smile" }));
  const prompts = {
    non_branded: await as((tx) =>
      createPrompt(tx, ws, biz, {
        text: "Best dentist",
        category: "discovery",
        cohort: "non_branded",
      }),
    ),
    branded: await as((tx) =>
      createPrompt(tx, ws, biz, {
        text: "Is Acme good?",
        category: "brand_research",
        cohort: "branded",
      }),
    ),
  };
  const { jobId } = await as((tx) =>
    requestBusinessJob(tx, ws, biz, "business_research", randomUUID()),
  );
  const add = async (cohort: "branded" | "non_branded", provider: string, mentioned: boolean) => {
    const id = (await saveLLMObservation(t.db, {
      workspaceId: ws,
      businessId: biz,
      promptId: prompts[cohort],
      promptVersion: 1,
      jobId,
      provider,
      model: "m",
      mode: "model_only",
      status: "success",
      latencyMs: 1,
      idempotencyKey: randomUUID(),
    }))!;
    const entity = (type: "target" | "competitor", name: string, m: boolean) => ({
      entityType: type,
      competitorId: type === "competitor" ? rival : null,
      entityName: name,
      matchLevel: m ? ("exact" as const) : ("not_matched" as const),
      mentioned: m,
      mentionCount: m ? 1 : 0,
      recommendationStatus: m ? ("recommended" as const) : ("not_mentioned" as const),
      sentiment: m ? ("positive" as const) : ("unknown" as const),
      listPosition: m ? 1 : null,
      excerpt: null,
      reason: "test",
      confidence: 0.9,
    });
    await saveObservationClassification(
      t.db,
      { id, workspaceId: ws, businessId: biz },
      [entity("target", "Acme", mentioned), entity("competitor", "Smile", true)],
      [],
      { method: "deterministic", version: "test" },
    );
  };
  await add("non_branded", "openai", true);
  await add("non_branded", "openai", false);
  await add("non_branded", "anthropic", false);
  await add("branded", "openai", true);
});
afterAll(() => t.close());

describe("visibility service", () => {
  it("defaults to the non-branded model-only segment and never merges cohorts", async () => {
    const v = await getVisibility(owner, ws, biz, visibilityQuerySchema.parse({}));
    expect(v.segment).toMatchObject({ mode: "model_only", cohort: "non_branded" });
    expect(v.overview.sample.valid).toBe(3);
    expect(v.overview.mentionRate.count).toBe(1);
    expect(v.byProvider.map((p) => [p.provider, p.metrics.sample.valid])).toEqual([
      ["anthropic", 1],
      ["openai", 2],
    ]);
    expect(v.byCohort.map((c) => c.cohort)).toEqual(["branded", "non_branded"]);
    expect(v.competitors[0]).toMatchObject({ name: "Smile" });
    expect(v.competitors[0]!.mentionRate.value).toBe(1);
    expect(v.trend).toHaveLength(1);

    const branded = await getVisibility(
      owner,
      ws,
      biz,
      visibilityQuerySchema.parse({ cohort: "branded" }),
    );
    expect(branded.overview.mentionRate.value).toBe(1);
    const openai = await getVisibility(
      owner,
      ws,
      biz,
      visibilityQuerySchema.parse({ provider: "openai" }),
    );
    expect(openai.overview.sample.valid).toBe(2);
  });

  it("hides other workspaces' data", async () => {
    await expect(
      getVisibility(outsider, ws, biz, visibilityQuerySchema.parse({})),
    ).rejects.toBeInstanceOf(ApiError);
  });
});
