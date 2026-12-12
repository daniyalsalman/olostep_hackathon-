import {
  createWorkspace,
  listMyNotifications,
  recordUsageEvent,
  saveWorkspaceLimits,
  withUserContext,
} from "@avp/database";
import { createTestDatabase, type TestDatabase } from "@avp/database/testing";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { assertRunWithinBudget, notifyBudgetUsage } from "./budget";

let t: TestDatabase;
let owner: string;
let ws: string;
const log = { warn: vi.fn() };
const as = <T>(fn: Parameters<typeof withUserContext<T>>[2]) =>
  withUserContext(t.db, { authUserId: owner }, fn);

beforeAll(async () => {
  t = await createTestDatabase();
  owner = await t.signUp("owner@example.com");
  ws = await as((tx) => createWorkspace(tx, { name: "Acme", slug: "acme" }));
});
afterAll(() => t.close());

describe("budget preflight", () => {
  it("allows everything without limits", async () => {
    await expect(
      assertRunWithinBudget(t.db, { workspaceId: ws, requests: 10_000, estimatedCostUsd: 999 }),
    ).resolves.toBeUndefined();
  });

  it("rejects runs over the request limit or the monthly budget", async () => {
    await as((tx) =>
      saveWorkspaceLimits(tx, ws, {
        monthlyBudgetUsd: 1,
        maxRequestsPerRun: 50,
        alertThreshold: 0.8,
      }),
    );
    await expect(
      assertRunWithinBudget(t.db, { workspaceId: ws, requests: 51, estimatedCostUsd: 0 }),
    ).rejects.toMatchObject({ code: "REQUEST_LIMIT_EXCEEDED" });
    await recordUsageEvent(t.db, {
      workspaceId: ws,
      provider: "openai",
      operation: "llm_model_only",
      estimatedCostUsd: 0.85,
      requestRef: "r1",
    });
    await expect(
      assertRunWithinBudget(t.db, { workspaceId: ws, requests: 10, estimatedCostUsd: 0.2 }),
    ).rejects.toMatchObject({ code: "BUDGET_EXCEEDED" });
    await expect(
      assertRunWithinBudget(t.db, { workspaceId: ws, requests: 10, estimatedCostUsd: 0.1 }),
    ).resolves.toBeUndefined();
  });

  it("alerts once per month when the threshold is crossed", async () => {
    await notifyBudgetUsage(t.db, ws, log);
    await notifyBudgetUsage(t.db, ws, log);
    const mine = await as((tx) => listMyNotifications(tx, ws));
    expect(mine.items.filter((n) => n.notificationType === "usage_limit_approached")).toHaveLength(
      1,
    );
    expect(mine.items[0]!.title).toBe("80% of the monthly budget used");
  });
});
