import {
  createBusiness,
  createPrompt,
  createWorkspace,
  getMonitoringRun,
  listObservationEntities,
  listRunObservations,
  requestMonitoringRun,
  retryMonitoringRun,
  cancelMonitoringRun,
  upsertMonitoringConfig,
  withUserContext,
} from "@avp/database";
import { createTestDatabase, type TestDatabase } from "@avp/database/testing";
import type { LLMProvider, NormalizedLLMResponse } from "@avp/llm-providers";
import type { Enqueue } from "@avp/queue";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { RetryableJobError } from "../jobs/errors";
import { runMonitoringRun, type MonitoringRunDeps } from "./processor";
import { runSchedulerTick } from "./scheduler";

let t: TestDatabase;
let owner: string;
let ws: string;
let biz: string;
const log = { info: vi.fn(), warn: vi.fn(), error: vi.fn() } as unknown as MonitoringRunDeps["log"];
const as = <T>(fn: Parameters<typeof withUserContext<T>>[2]) =>
  withUserContext(t.db, { authUserId: owner }, fn);
const models = { openai: "gpt-test", anthropic: "claude-test", gemini: undefined };

function answer(
  provider: "openai" | "anthropic",
  promptId: string,
  ok: boolean,
  retryable = false,
): NormalizedLLMResponse {
  return {
    provider,
    model: `${provider}-test`,
    promptId,
    answerText: ok ? "Acme Dental is great" : "",
    citations: [],
    requestedMode: "model_only",
    searchUsed: false,
    groundingUsed: false,
    usage: { inputTokens: 1, outputTokens: 1 },
    latencyMs: 5,
    metadata: {},
    status: ok ? "success" : "failed",
    ...(ok ? {} : { error: { code: "UPSTREAM", message: "down", retryable } }),
  } as NormalizedLLMResponse;
}

function fake(
  provider: "openai" | "anthropic",
  behave: () => { ok: boolean; retryable?: boolean },
) {
  return {
    generateAnswer: vi.fn(async (input: { promptId: string }) => {
      const b = behave();
      return answer(provider, input.promptId, b.ok, b.retryable);
    }),
  } as unknown as LLMProvider;
}

const input = (jobId: string, attempt = 1, maxAttempts = 3) => ({
  jobId,
  workspaceId: ws,
  attempt,
  maxAttempts,
});

beforeAll(async () => {
  t = await createTestDatabase();
  owner = await t.signUp("owner@example.com");
  ws = await as((tx) => createWorkspace(tx, { name: "Acme", slug: "acme" }));
  biz = await as((tx) => createBusiness(tx, ws, { name: "Acme Dental" }, {}));
  await as((tx) =>
    createPrompt(tx, ws, biz, {
      text: "Best dentist in Austin",
      category: "recommendation",
      cohort: "non_branded",
    }),
  );
  await as((tx) =>
    upsertMonitoringConfig(tx, ws, biz, {
      providers: ["openai", "anthropic"],
      modes: ["model_only"],
      repetitionCount: 2,
      maxPrompts: 10,
      frequency: "manual",
      enabled: true,
      geoCountry: "US",
      geoCity: "Austin",
    }),
  );
});
afterAll(() => t.close());

const newRun = () => as((tx) => requestMonitoringRun(tx, ws, biz, randomUUID(), randomUUID()));
const runOf = (id: string) => as((tx) => getMonitoringRun(tx, ws, id));

describe("monitoring run processor", () => {
  it("completes the full matrix and passes geo context", async () => {
    const { runId, jobId } = await newRun();
    const openai = fake("openai", () => ({ ok: true }));
    const anthropic = fake("anthropic", () => ({ ok: true }));
    const res = await runMonitoringRun(
      { db: t.db, providers: { openai, anthropic }, models, log },
      input(jobId),
    );
    expect(res).toMatchObject({ status: "completed", succeeded: 4, failed: 0 });
    expect(openai.generateAnswer).toHaveBeenCalledWith(
      expect.objectContaining({ geographicContext: { city: "Austin", country: "US" } }),
    );
    expect(await runOf(runId)).toMatchObject({ status: "completed", succeededTasks: 4 });
    const observations = await as((tx) => listRunObservations(tx, runId));
    expect(observations).toHaveLength(4);
    const entities = await as((tx) =>
      listObservationEntities(
        tx,
        observations.map((o) => o.id),
      ),
    );
    expect(entities).toHaveLength(4);
    expect(entities.every((e) => e.entityType === "target" && e.mentioned)).toBe(true);
    expect(res).toMatchObject({ classified: 4 });
  });

  it("keeps successes when a provider fails, then retries only failed tasks", async () => {
    const { runId, jobId } = await newRun();
    let anthropicUp = false;
    const openai = fake("openai", () => ({ ok: true }));
    const anthropic = fake("anthropic", () => ({ ok: anthropicUp }));
    const deps = { db: t.db, providers: { openai, anthropic }, models, log };
    expect(await runMonitoringRun(deps, input(jobId))).toMatchObject({
      status: "partially_completed",
      succeeded: 2,
    });

    anthropicUp = true;
    const retryJob = await as((tx) => retryMonitoringRun(tx, ws, runId, randomUUID()));
    expect(await runMonitoringRun(deps, input(retryJob))).toMatchObject({
      status: "completed",
      attempted: 2,
    });
    expect(openai.generateAnswer).toHaveBeenCalledTimes(2);
    // Failed attempts stay in the audit trail; success is counted per task.
    expect(await as((tx) => listRunObservations(tx, runId))).toHaveLength(6);
    expect(await runOf(runId)).toMatchObject({
      status: "completed",
      succeededTasks: 4,
      failedTasks: 0,
    });
  });

  it("defers retryable failures to queue retries without re-calling finished tasks", async () => {
    const { runId, jobId } = await newRun();
    let calls = 0;
    const openai = fake("openai", () => ({ ok: true }));
    const anthropic = fake("anthropic", () => ({ ok: ++calls > 1, retryable: true }));
    const deps = { db: t.db, providers: { openai, anthropic }, models, log };
    await expect(runMonitoringRun(deps, input(jobId, 1))).rejects.toBeInstanceOf(RetryableJobError);
    expect(await runMonitoringRun(deps, input(jobId, 2))).toMatchObject({ status: "completed" });
    expect(openai.generateAnswer).toHaveBeenCalledTimes(2);
    expect((await runOf(runId))?.succeededTasks).toBe(4);
  });

  it("stops when the run is cancelled", async () => {
    const { runId, jobId } = await newRun();
    await as((tx) => cancelMonitoringRun(tx, ws, runId));
    const openai = fake("openai", () => ({ ok: true }));
    expect(
      await runMonitoringRun({ db: t.db, providers: { openai }, models, log }, input(jobId)),
    ).toEqual({
      skipped: true,
    });
    expect(openai.generateAnswer).not.toHaveBeenCalled();
    expect((await runOf(runId))?.status).toBe("cancelled");
  });

  it("scheduler creates and enqueues due runs once", async () => {
    await as((tx) =>
      upsertMonitoringConfig(tx, ws, biz, {
        providers: ["openai"],
        modes: ["model_only"],
        repetitionCount: 1,
        maxPrompts: 5,
        frequency: "weekly",
        enabled: true,
        geoCountry: null,
        geoCity: null,
      }),
    );
    const enqueue = vi.fn<Enqueue>(async () => undefined);
    const later = new Date(Date.now() + 1000);
    expect(await runSchedulerTick({ db: t.db, enqueue, log }, later)).toEqual({
      due: 1,
      created: 1,
      reportsDue: 0,
      reportsCreated: 0,
    });
    expect(await runSchedulerTick({ db: t.db, enqueue, log }, later)).toEqual({
      due: 0,
      created: 0,
      reportsDue: 0,
      reportsCreated: 0,
    });
    expect(enqueue).toHaveBeenCalledWith(
      "monitoring-runs",
      expect.objectContaining({ workspaceId: ws }),
    );
  });
});
