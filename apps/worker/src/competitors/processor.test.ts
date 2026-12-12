import {
  createBusiness,
  createWorkspace,
  listCompetitors,
  requestCompetitorDiscovery,
  withUserContext,
} from "@avp/database";
import { createTestDatabase, type TestDatabase } from "@avp/database/testing";
import { OlostepError } from "@avp/olostep";
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { PermanentJobError } from "../jobs/errors";
import { runCompetitorDiscovery, type DiscoveryDeps } from "./processor";

let t: TestDatabase;
let owner: string;
let ws: string;
const log = { info: vi.fn(), warn: vi.fn(), error: vi.fn() } as unknown as DiscoveryDeps["log"];
const usage = { credits: 1, costUsd: 0 };

function fakeSearch(impl?: DiscoveryDeps["olostep"]["search"]): DiscoveryDeps["olostep"] {
  return {
    search:
      impl ??
      vi.fn(async ({ query }: { query: string }) => ({
        id: `s_${query}`,
        links: [
          {
            url: "https://brightteeth.com/",
            title: "Bright Teeth | Austin",
            description: null,
            markdown: null,
          },
          { url: "https://www.yelp.com/x", title: "Yelp", description: null, markdown: null },
        ],
        usage,
      })),
  } as DiscoveryDeps["olostep"];
}

const as = <T>(fn: Parameters<typeof withUserContext<T>>[2]) =>
  withUserContext(t.db, { authUserId: owner }, fn);

async function newJob() {
  return as(async (tx) => {
    const biz = await createBusiness(
      tx,
      ws,
      { name: `Acme ${randomUUID()}`, website: "https://acme.example", category: "Dentist" },
      { services: [{ name: "Implants" }], locations: [{ city: "Austin" }] },
    );
    const { jobId } = await requestCompetitorDiscovery(tx, ws, biz, randomUUID());
    return { biz, jobId };
  });
}

async function job(jobId: string) {
  const r = (await t.db.execute(
    sql`select status, error, output_metadata from public.jobs where id = ${jobId}`,
  )) as unknown as { rows: Record<string, unknown>[] };
  return r.rows[0];
}

beforeAll(async () => {
  t = await createTestDatabase();
  owner = await t.signUp("owner@example.com");
  ws = await withUserContext(t.db, { authUserId: owner }, (tx) =>
    createWorkspace(tx, { name: "Acme", slug: "acme" }),
  );
});
afterAll(() => t.close());

const input = (jobId: string, attempt = 1) => ({ jobId, workspaceId: ws, attempt, maxAttempts: 3 });

describe("competitor discovery processor", () => {
  it("suggests recurring competitors with evidence and is idempotent", async () => {
    const { biz, jobId } = await newJob();
    const res = await runCompetitorDiscovery(
      { db: t.db, olostep: fakeSearch(), log },
      input(jobId),
    );
    expect(res).toMatchObject({ skipped: false, suggestionsAdded: 1, queries: 4 });
    const rows = await as((tx) => listCompetitors(tx, biz));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      name: "Bright Teeth",
      status: "suggested",
      source: "inferred",
    });
    expect(await job(jobId)).toMatchObject({ status: "completed" });

    const again = await runCompetitorDiscovery(
      { db: t.db, olostep: fakeSearch(), log },
      input(jobId),
    );
    expect(again).toEqual({ skipped: true });
  });

  it("retries transient failures and fails permanently on the last attempt", async () => {
    const { jobId } = await newJob();
    const failing = fakeSearch(
      vi.fn(async () => {
        throw new OlostepError("down", 503, "UNAVAILABLE", true);
      }) as unknown as DiscoveryDeps["olostep"]["search"],
    );
    await expect(
      runCompetitorDiscovery({ db: t.db, olostep: failing, log }, input(jobId, 1)),
    ).rejects.toBeInstanceOf(OlostepError);
    expect(await job(jobId)).toMatchObject({ status: "queued" });
    await expect(
      runCompetitorDiscovery({ db: t.db, olostep: failing, log }, input(jobId, 3)),
    ).rejects.toBeInstanceOf(OlostepError);
    expect(await job(jobId)).toMatchObject({ status: "failed" });
  });

  it("rejects unknown jobs permanently", async () => {
    await expect(
      runCompetitorDiscovery({ db: t.db, olostep: fakeSearch(), log }, input(randomUUID())),
    ).rejects.toBeInstanceOf(PermanentJobError);
  });
});
