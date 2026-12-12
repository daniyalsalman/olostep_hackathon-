import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { pgErrorCode } from "../src/errors";
import { createBusiness } from "../src/repositories/businesses";
import { saveLLMObservation } from "../src/repositories/llm-observations";
import {
  cancelMonitoringRun,
  completedRunTasks,
  createScheduledRun,
  dueMonitoringConfigs,
  finalizeRun,
  getMonitoringConfig,
  getMonitoringRun,
  listMonitoringRuns,
  loadRunForJob,
  requestMonitoringRun,
  retryMonitoringRun,
  upsertMonitoringConfig,
  type MonitoringConfigFields,
} from "../src/repositories/monitoring";
import { createPrompt } from "../src/repositories/prompts";
import { createWorkspace } from "../src/repositories/workspaces";
import { withUserContext } from "../src/rls";
import { createTestDatabase, type TestDatabase } from "./harness";

let t: TestDatabase;
let owner: string;
let analyst: string;
let stranger: string;
let ws: string;
let biz: string;
const as = <T>(id: string, fn: Parameters<typeof withUserContext<T>>[2]) =>
  withUserContext(t.db, { authUserId: id }, fn);
const code = (p: Promise<unknown>) =>
  p.then(
    () => undefined,
    (e: unknown) => pgErrorCode(e),
  );
const config: MonitoringConfigFields = {
  providers: ["openai", "anthropic"],
  modes: ["model_only"],
  repetitionCount: 2,
  maxPrompts: 1,
  frequency: "manual",
  enabled: true,
  geoCountry: "US",
  geoCity: null,
};

beforeAll(async () => {
  t = await createTestDatabase();
  owner = await t.signUp("owner@example.com");
  analyst = await t.signUp("analyst@example.com");
  stranger = await t.signUp("stranger@example.com");
  ws = await as(owner, (tx) => createWorkspace(tx, { name: "Acme", slug: "acme" }));
  await t.db.execute(
    sql`insert into public.workspace_members (workspace_id, user_id, role) values (${ws}, ${await t.profileId(analyst)}, 'analyst')`,
  );
  biz = await as(owner, (tx) => createBusiness(tx, ws, { name: "Acme Dental" }, {}));
});
afterAll(() => t.close());

describe("monitoring", () => {
  it("only admins configure; members read; invalid configs are rejected", async () => {
    expect(await code(as(analyst, (tx) => upsertMonitoringConfig(tx, ws, biz, config)))).toBe(
      "42501",
    );
    expect(
      await code(
        as(owner, (tx) => upsertMonitoringConfig(tx, ws, biz, { ...config, providers: ["bogus"] })),
      ),
    ).toBe("23514");
    const saved = await as(owner, (tx) => upsertMonitoringConfig(tx, ws, biz, config));
    expect(saved).toMatchObject({ repetitionCount: 2, nextRunAt: null });
    expect(await as(analyst, (tx) => getMonitoringConfig(tx, biz))).toMatchObject({
      maxPrompts: 1,
    });
    expect(await as(stranger, (tx) => getMonitoringConfig(tx, biz))).toBeNull();
  });

  it("requires approved prompts, freezes the top prompts and dedupes by request key", async () => {
    const key = randomUUID();
    expect(
      await code(as(owner, (tx) => requestMonitoringRun(tx, ws, biz, key, randomUUID()))),
    ).toBe("22023");
    const low = await as(owner, (tx) =>
      createPrompt(tx, ws, biz, {
        text: "low prompt",
        category: "discovery",
        cohort: "non_branded",
        priority: 10,
      }),
    );
    const high = await as(owner, (tx) =>
      createPrompt(tx, ws, biz, {
        text: "high prompt",
        category: "discovery",
        cohort: "non_branded",
        priority: 90,
      }),
    );
    expect(
      await code(as(analyst, (tx) => requestMonitoringRun(tx, ws, biz, key, randomUUID()))),
    ).toBe("42501");
    const first = await as(owner, (tx) => requestMonitoringRun(tx, ws, biz, key, randomUUID()));
    const again = await as(owner, (tx) => requestMonitoringRun(tx, ws, biz, key, randomUUID()));
    expect(first.created).toBe(true);
    expect(again).toEqual({ ...first, created: false });

    const run = await as(analyst, (tx) => getMonitoringRun(tx, ws, first.runId));
    expect(run).toMatchObject({ status: "queued", totalTasks: 4, trigger: "manual" });
    expect(run!.configSnapshot.prompts.map((p) => p.id)).toEqual([high]);
    expect(low).toBeTruthy();
    expect(await loadRunForJob(t.db, first.jobId, ws)).toMatchObject({ run: { id: first.runId } });
  });

  it("finalizes partial runs, retries failures and cancels active runs", async () => {
    const { runId, jobId } = await as(owner, (tx) =>
      requestMonitoringRun(tx, ws, biz, randomUUID(), randomUUID()),
    );
    const run = (await loadRunForJob(t.db, jobId, ws))!.run;
    const prompt = run.configSnapshot.prompts[0]!;
    const obs = (provider: string, repetition: number, status: string) =>
      saveLLMObservation(t.db, {
        workspaceId: ws,
        businessId: biz,
        promptId: prompt.id,
        promptVersion: prompt.version,
        jobId,
        monitoringRunId: runId,
        repetition,
        provider,
        model: "m",
        mode: "model_only",
        status,
        latencyMs: 1,
        idempotencyKey: `${runId}:${provider}:${repetition}:${status}`,
      });
    await obs("openai", 1, "success");
    await obs("openai", 2, "success");
    await obs("anthropic", 1, "failed");
    expect((await completedRunTasks(t.db, runId)).size).toBe(2);
    expect(await finalizeRun(t.db, runId)).toEqual({
      status: "partially_completed",
      succeeded: 2,
      failed: 2,
    });

    expect(await code(as(analyst, (tx) => retryMonitoringRun(tx, ws, runId, randomUUID())))).toBe(
      "42501",
    );
    const retryJob = await as(owner, (tx) => retryMonitoringRun(tx, ws, runId, randomUUID()));
    expect(await loadRunForJob(t.db, retryJob, ws)).toMatchObject({
      run: { retryCount: 1, status: "queued" },
    });
    expect(await loadRunForJob(t.db, jobId, ws)).toBeNull();

    await as(owner, (tx) => cancelMonitoringRun(tx, ws, runId));
    expect(await code(as(owner, (tx) => cancelMonitoringRun(tx, ws, runId)))).toBe("55000");
    expect(await code(as(owner, (tx) => cancelMonitoringRun(tx, ws, randomUUID())))).toBe("P0002");
    expect((await finalizeRun(t.db, runId))?.status).toBe("cancelled");
    expect((await as(analyst, (tx) => listMonitoringRuns(tx, biz))).length).toBeGreaterThanOrEqual(
      2,
    );
  });

  it("schedules due configs once per slot and advances the schedule", async () => {
    await as(owner, (tx) => upsertMonitoringConfig(tx, ws, biz, { ...config, frequency: "daily" }));
    const due = await dueMonitoringConfigs(t.db, new Date(Date.now() + 1000));
    expect(due).toHaveLength(1);
    const cfg = { ...due[0]!, nextRunAt: due[0]!.nextRunAt! };
    const res = await createScheduledRun(t.db, cfg, randomUUID());
    expect(res.result?.created).toBe(true);
    expect(await dueMonitoringConfigs(t.db, new Date(Date.now() + 1000))).toHaveLength(0);
    const after = await as(owner, (tx) => getMonitoringConfig(tx, biz));
    expect(after!.nextRunAt!.getTime()).toBeGreaterThan(Date.now() + 23 * 3600_000);
  });
});
