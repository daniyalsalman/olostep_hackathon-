import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createBusiness } from "../src/repositories/businesses";
import { requestBusinessJob } from "../src/repositories/jobs";
import { saveLLMObservation } from "../src/repositories/llm-observations";
import { createPrompt } from "../src/repositories/prompts";
import {
  getWorkspaceLimits,
  loadWorkspaceLimits,
  monthToDateSpend,
  recordUsageEvent,
  saveWorkspaceLimits,
  usageSummary,
} from "../src/repositories/usage";
import { createWorkspace } from "../src/repositories/workspaces";
import { withUserContext } from "../src/rls";
import { createTestDatabase, type TestDatabase } from "./harness";

let t: TestDatabase;
let owner: string;
let viewer: string;
let ws: string;
let biz: string;
let jobId: string;
let promptId: string;
const as = <T>(id: string, fn: Parameters<typeof withUserContext<T>>[2]) =>
  withUserContext(t.db, { authUserId: id }, fn);

beforeAll(async () => {
  t = await createTestDatabase();
  owner = await t.signUp("owner@example.com");
  viewer = await t.signUp("viewer@example.com");
  ws = await as(owner, (tx) => createWorkspace(tx, { name: "Acme", slug: "acme" }));
  await t.db.execute(
    sql`insert into public.workspace_members (workspace_id, user_id, role) values (${ws}, ${await t.profileId(viewer)}, 'viewer')`,
  );
  biz = await as(owner, (tx) => createBusiness(tx, ws, { name: "Acme Dental" }, {}));
  promptId = await as(owner, (tx) =>
    createPrompt(tx, ws, biz, {
      text: "Best dentist",
      category: "discovery",
      cohort: "non_branded",
    }),
  );
  ({ jobId } = await as(owner, (tx) =>
    requestBusinessJob(tx, ws, biz, "business_research", randomUUID()),
  ));
});
afterAll(() => t.close());

describe("usage", () => {
  it("records idempotently and resolves the business from the job", async () => {
    const event = {
      workspaceId: ws,
      jobId,
      provider: "olostep",
      operation: "search",
      estimatedCostUsd: 0.002,
      actualCostUsd: 0.003,
      requestRef: "olostep:search:s1",
    };
    await recordUsageEvent(t.db, event);
    await recordUsageEvent(t.db, event);
    expect(await monthToDateSpend(t.db, ws)).toBeCloseTo(0.003);
  });

  it("records one LLM usage event per stored successful observation", async () => {
    const base = {
      workspaceId: ws,
      businessId: biz,
      promptId,
      promptVersion: 1,
      jobId,
      provider: "openai",
      model: "openai/gpt-4o-mini",
      mode: "model_only",
      answerText: "x",
      latencyMs: 1,
    };
    const key = randomUUID();
    await saveLLMObservation(t.db, {
      ...base,
      status: "success",
      idempotencyKey: key,
      usage: { inputTokens: 1_000_000, outputTokens: 0, estimatedCost: 0.5 },
      providerMetadata: { route: "openrouter" },
    });
    await saveLLMObservation(t.db, { ...base, status: "success", idempotencyKey: key });
    await saveLLMObservation(t.db, { ...base, status: "failed", idempotencyKey: randomUUID() });
    const summary = await as(owner, (tx) => usageSummary(tx, ws));
    expect(summary.totals.requests).toBe(2);
    const llm = summary.byProvider.find((p) => p.provider === "openai");
    expect(llm).toMatchObject({ operation: "llm_model_only", requests: 1, inputTokens: 1_000_000 });
    expect(llm!.costUsd).toBeCloseTo(0.5); // provider-reported cost wins over the estimate
    expect(summary.daily).toHaveLength(1);
  });

  it("usage is visible to analysts+, not viewers", async () => {
    const summary = await as(viewer, (tx) => usageSummary(tx, ws));
    expect(summary.totals.requests).toBe(0);
  });

  it("limits default to none and only admins change them", async () => {
    expect(await loadWorkspaceLimits(t.db, ws)).toEqual({
      monthlyBudgetUsd: null,
      maxRequestsPerRun: null,
      alertThreshold: 0.8,
    });
    await expect(
      as(viewer, (tx) =>
        saveWorkspaceLimits(tx, ws, {
          monthlyBudgetUsd: 5,
          maxRequestsPerRun: 10,
          alertThreshold: 0.8,
        }),
      ),
    ).rejects.toThrow();
    await as(owner, (tx) =>
      saveWorkspaceLimits(tx, ws, {
        monthlyBudgetUsd: 5,
        maxRequestsPerRun: 10,
        alertThreshold: 0.9,
      }),
    );
    expect(await as(owner, (tx) => getWorkspaceLimits(tx, ws))).toMatchObject({
      monthlyBudgetUsd: 5,
      maxRequestsPerRun: 10,
    });
  });
});
