import { schema } from "@avp/database";
import { createTestDatabase, type TestDatabase } from "@avp/database/testing";
import type { Enqueue } from "@avp/queue";
import {
  ApiError,
  createBusinessSchema,
  createPromptSchema,
  monitoringConfigSchema,
} from "@avp/validation";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createWorkspaceBusiness } from "../businesses/service";
import { addPrompt } from "../prompts/service";
import { createWorkspaceForUser, type RequestContext } from "../workspaces/service";
import {
  cancelRun,
  getBusinessMonitoring,
  getRunDetail,
  retryRun,
  saveMonitoringConfig,
  startMonitoringRun,
} from "./service";

let t: TestDatabase;
let owner: RequestContext;
let viewer: RequestContext;
let ws: string;
let biz: string;
const ctx = (id: string): RequestContext => ({ db: t.db, authUserId: id });
const code = (p: Promise<unknown>) =>
  p.then(
    () => "none",
    (e: unknown) =>
      e instanceof ApiError
        ? e.code
        : e instanceof Error && e.name === "ForbiddenError"
          ? "FORBIDDEN"
          : String(e),
  );

beforeAll(async () => {
  t = await createTestDatabase();
  owner = ctx(await t.signUp("owner@example.com"));
  viewer = ctx(await t.signUp("viewer@example.com"));
  ws = (await createWorkspaceForUser(owner, { name: "Agency" })).id;
  await t.db
    .insert(schema.workspaceMembers)
    .values({ workspaceId: ws, userId: await t.profileId(viewer.authUserId), role: "viewer" });
  biz = (await createWorkspaceBusiness(owner, ws, createBusinessSchema.parse({ name: "Acme" })))!
    .id;
});
afterAll(() => t.close());

describe("monitoring service", () => {
  it("configures, starts idempotently, cancels and rejects invalid retries", async () => {
    const enqueue = vi.fn<Enqueue>(async () => undefined);
    const cfg = monitoringConfigSchema.parse({ providers: ["openai"], modes: ["model_only"] });
    expect(await code(saveMonitoringConfig(viewer, ws, biz, cfg))).toBe("FORBIDDEN");
    await saveMonitoringConfig(owner, ws, biz, cfg);

    const key = randomUUID();
    expect(await code(startMonitoringRun(owner, enqueue, ws, biz, key))).toBe("VALIDATION_FAILED");
    await addPrompt(
      owner,
      ws,
      biz,
      createPromptSchema.parse({
        text: "Best dentist",
        category: "discovery",
        cohort: "non_branded",
      }),
    );
    expect(await code(startMonitoringRun(owner, null, ws, biz, key))).toBe("SERVICE_UNAVAILABLE");
    expect(await code(startMonitoringRun(viewer, enqueue, ws, biz, key))).toBe("FORBIDDEN");
    const a = await startMonitoringRun(owner, enqueue, ws, biz, key);
    const b = await startMonitoringRun(owner, enqueue, ws, biz, key);
    expect(b.runId).toBe(a.runId);
    expect(enqueue).toHaveBeenCalledWith(
      "monitoring-runs",
      expect.objectContaining({ jobId: a.jobId }),
    );

    const overview = await getBusinessMonitoring(viewer, ws, biz);
    expect(overview.config).toMatchObject({ providers: ["openai"] });
    expect(overview.runs[0]).toMatchObject({ id: a.runId, status: "queued", promptCount: 1 });
    expect((await getRunDetail(viewer, ws, a.runId)).observations).toEqual([]);

    expect(await code(retryRun(owner, enqueue, ws, a.runId))).toBe("CONFLICT");
    expect(await cancelRun(owner, ws, a.runId)).toEqual({ cancelled: true });
    expect(await code(cancelRun(owner, ws, a.runId))).toBe("CONFLICT");
    expect(await code(getRunDetail(viewer, ws, randomUUID()))).toBe("RESOURCE_NOT_FOUND");
  });
});
