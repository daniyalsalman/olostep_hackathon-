import { randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { pgErrorCode } from "../src/errors";
import { createBusiness } from "../src/repositories/businesses";
import {
  listLLMObservations,
  requestPromptObservations,
  saveLLMObservation,
} from "../src/repositories/llm-observations";
import { createPrompt } from "../src/repositories/prompts";
import { createWorkspace } from "../src/repositories/workspaces";
import { withUserContext } from "../src/rls";
import { jobs, llmObservations } from "../src/schema";
import type { SupportedLlmProvider, TestingMode } from "@avp/shared";
import { createTestDatabase, type TestDatabase } from "./harness";

let t: TestDatabase;
let owner: string;
let analyst: string;
let viewer: string;
let stranger: string;
let ws: string;
let biz: string;
let approvedPrompt: string;
const as = <T>(id: string, fn: Parameters<typeof withUserContext<T>>[2]) =>
  withUserContext(t.db, { authUserId: id }, fn);
const code = (p: Promise<unknown>) =>
  p.then(
    () => undefined,
    (e: unknown) => pgErrorCode(e),
  );

beforeAll(async () => {
  t = await createTestDatabase();
  owner = await t.signUp("owner@example.com");
  analyst = await t.signUp("analyst@example.com");
  viewer = await t.signUp("viewer@example.com");
  stranger = await t.signUp("stranger@example.com");
  ws = await as(owner, (tx) => createWorkspace(tx, { name: "Acme", slug: "acme" }));
  for (const [user, role] of [
    [analyst, "analyst"],
    [viewer, "viewer"],
  ] as const) {
    await t.db.execute(sql`insert into public.workspace_members (workspace_id, user_id, role)
      values (${ws}, ${await t.profileId(user)}, ${role})`);
  }
  biz = await as(owner, (tx) => createBusiness(tx, ws, { name: "Acme Dental" }, {}));
  approvedPrompt = await as(analyst, (tx) =>
    createPrompt(tx, ws, biz, {
      text: "Best dentist in Austin",
      category: "recommendation",
      cohort: "non_branded",
    }),
  );
});
afterAll(() => t.close());

describe("LLM observations", () => {
  it("accepts analyst requests, validates approved prompts and deduplicates retries", async () => {
    const input = {
      workspaceId: ws,
      businessId: biz,
      promptIds: [approvedPrompt],
      providers: ["openai"] as SupportedLlmProvider[],
      modes: ["model_only"] as TestingMode[],
      idempotencyKey: randomUUID(),
      correlationId: randomUUID(),
    };
    expect(await code(as(viewer, (tx) => requestPromptObservations(tx, input)))).toBe("42501");
    const requested = await as(analyst, (tx) => requestPromptObservations(tx, input));
    const retried = await as(analyst, (tx) =>
      requestPromptObservations(tx, { ...input, correlationId: randomUUID() }),
    );
    expect(requested.created).toBe(true);
    expect(retried).toEqual({ ...requested, created: false });
    const [job] = await t.db.select().from(jobs).where(eq(jobs.id, requested.jobId));
    expect(job?.inputMetadata).toEqual({
      promptIds: [approvedPrompt],
      providers: ["openai"],
      modes: ["model_only"],
    });
    expect(await code(as(stranger, (tx) => requestPromptObservations(tx, input)))).toBe("42501");
  });

  it("persists append-only responses and exposes them only to workspace members", async () => {
    const request = await as(analyst, (tx) =>
      requestPromptObservations(tx, {
        workspaceId: ws,
        businessId: biz,
        promptIds: [approvedPrompt],
        providers: ["gemini"],
        modes: ["web_grounded"],
        idempotencyKey: randomUUID(),
        correlationId: randomUUID(),
      }),
    );
    const idempotencyKey = `${request.jobId}:${approvedPrompt}:v1:gemini:web_grounded`;
    await saveLLMObservation(t.db, {
      workspaceId: ws,
      businessId: biz,
      promptId: approvedPrompt,
      promptVersion: 1,
      jobId: request.jobId,
      provider: "gemini",
      model: "test-model",
      mode: "web_grounded",
      status: "success",
      responseId: "response-1",
      answerText: "Acme is recommended.",
      citations: [{ url: "https://example.com", title: "Source" }],
      usage: { inputTokens: 10, outputTokens: 5 },
      providerMetadata: { stepTypes: ["google_search_call"] },
      error: null,
      searchUsed: true,
      groundingUsed: true,
      latencyMs: 300,
      idempotencyKey,
    });
    await saveLLMObservation(t.db, {
      workspaceId: ws,
      businessId: biz,
      promptId: approvedPrompt,
      promptVersion: 1,
      jobId: request.jobId,
      provider: "gemini",
      model: "test-model",
      mode: "web_grounded",
      status: "success",
      answerText: "Duplicate should be ignored.",
      citations: [],
      usage: {},
      providerMetadata: {},
      error: null,
      searchUsed: false,
      groundingUsed: false,
      latencyMs: 1,
      idempotencyKey,
    });
    expect(await as(viewer, (tx) => listLLMObservations(tx, ws, biz))).toMatchObject([
      { answerText: "Acme is recommended.", provider: "gemini", groundingUsed: true },
    ]);
    expect(await as(stranger, (tx) => listLLMObservations(tx, ws, biz))).toHaveLength(0);
    expect(await t.db.select({ id: llmObservations.id }).from(llmObservations)).toHaveLength(1);
  });
});
