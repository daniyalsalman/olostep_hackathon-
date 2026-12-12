import { recordUsageEvent } from "@avp/database";
import { createTestDatabase, type TestDatabase } from "@avp/database/testing";
import { ApiError } from "@avp/validation";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createWorkspaceForUser, type RequestContext } from "../workspaces/service";
import { getLimits, getUsage, getUsageForecast, updateLimits } from "./service";

let t: TestDatabase;
let owner: RequestContext;
let outsider: RequestContext;
let ws: string;

beforeAll(async () => {
  t = await createTestDatabase();
  owner = { db: t.db, authUserId: await t.signUp("owner@example.com") };
  outsider = { db: t.db, authUserId: await t.signUp("outsider@example.com") };
  ws = (await createWorkspaceForUser(owner, { name: "Agency" })).id;
});
afterAll(() => t.close());

describe("usage service", () => {
  it("summarises month-to-date usage with limits; outsiders get 404", async () => {
    await recordUsageEvent(t.db, {
      workspaceId: ws,
      provider: "olostep",
      operation: "search",
      estimatedCostUsd: 0.002,
      requestRef: "s1",
    });
    const usage = await getUsage(owner, ws);
    expect(usage.totals).toMatchObject({ requests: 1 });
    expect(usage.limits.monthlyBudgetUsd).toBeNull();
    await expect(getUsage(outsider, ws)).rejects.toBeInstanceOf(ApiError);
  });

  it("updates limits and forecasts with no schedules", async () => {
    expect(
      await updateLimits(owner, ws, {
        monthlyBudgetUsd: 10,
        maxRequestsPerRun: 100,
        alertThreshold: 0.8,
      }),
    ).toMatchObject({ monthlyBudgetUsd: 10 });
    expect(await getLimits(owner, ws)).toMatchObject({ maxRequestsPerRun: 100 });
    const forecast = await getUsageForecast(owner, ws);
    expect(forecast).toMatchObject({
      projectedScheduledMonthlyUsd: 0,
      monthlyBudgetUsd: 10,
      businesses: [],
    });
  });
});
