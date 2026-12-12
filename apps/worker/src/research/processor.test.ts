import {
  createBusiness,
  createWorkspace,
  requestBusinessResearch,
  withUserContext,
} from "@avp/database";
import { createTestDatabase, type TestDatabase } from "@avp/database/testing";
import { OlostepError } from "@avp/olostep";
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { PermanentJobError, runBusinessResearch, type ResearchDeps } from "./processor";

let t: TestDatabase;
let owner: string;
let ws: string;
const log = { info: vi.fn(), warn: vi.fn(), error: vi.fn() } as unknown as ResearchDeps["log"];
const usage = { credits: 1, costUsd: 0 };

function fakeOlostep(overrides: Partial<ResearchDeps["olostep"]> = {}): ResearchDeps["olostep"] {
  return {
    map: vi.fn(async () => ({
      id: "map_1",
      urls: [
        "https://acme.example/",
        "https://acme.example/about",
        "https://acme.example/services",
        "https://elsewhere.example/",
      ],
      usage,
    })),
    scrape: vi.fn(async ({ url }: { url: string }) => ({
      id: `scrape_${url}`,
      url,
      markdown: `# Page ${url}`,
      html: null,
      text: null,
      title: "Acme",
      statusCode: 200,
      links: ["https://www.linkedin.com/company/acme", "https://twitter.com/intent/tweet"],
      usage,
    })),
    ...overrides,
  } as ResearchDeps["olostep"];
}

async function newJob(website: string | null) {
  return withUserContext(t.db, { authUserId: owner }, async (tx) => {
    const biz = await createBusiness(tx, ws, { name: `Biz ${randomUUID()}`, website }, {});
    const { jobId } = await requestBusinessResearch(tx, ws, biz, randomUUID());
    return { biz, jobId };
  });
}

async function rows(jobId: string) {
  const r = (await t.db.execute(
    sql`select status, progress, error, output_metadata from public.jobs where id = ${jobId}`,
  )) as unknown as { rows: Record<string, unknown>[] };
  return r.rows;
}

beforeAll(async () => {
  t = await createTestDatabase();
  owner = await t.signUp("owner@example.com");
  ws = await withUserContext(t.db, { authUserId: owner }, (tx) =>
    createWorkspace(tx, { name: "Acme", slug: "acme" }),
  );
});
afterAll(() => t.close());

describe("runBusinessResearch", () => {
  it("maps, scrapes key pages and adds inferred identifiers", async () => {
    const { biz, jobId } = await newJob("https://acme.example");
    const olostep = fakeOlostep();
    const result = await runBusinessResearch(
      { db: t.db, olostep, log },
      { jobId, workspaceId: ws, attempt: 1, maxAttempts: 5 },
    );
    expect(result).toMatchObject({
      urlsDiscovered: 3,
      pagesScraped: 3,
      pagesFailed: 0,
      identifiersAdded: 1,
      olostepCredits: 4,
    });
    const [j] = await rows(jobId);
    expect(j).toMatchObject({ status: "completed", progress: 100 });
    const pages = await t.db.execute(
      sql`select url, content_hash from public.crawled_pages where business_id = ${biz}`,
    );
    expect((pages as unknown as { rows: unknown[] }).rows).toHaveLength(3);
    const ids = await t.db.execute(
      sql`select identifier_value, source, confidence from public.business_identifiers where business_id = ${biz}`,
    );
    expect((ids as unknown as { rows: unknown[] }).rows).toEqual([
      {
        identifier_value: "https://linkedin.com/company/acme",
        source: "inferred",
        confidence: 0.7,
      },
    ]);
  });

  it("fails permanently without a website", async () => {
    const { jobId } = await newJob(null);
    await expect(
      runBusinessResearch(
        { db: t.db, olostep: fakeOlostep(), log },
        { jobId, workspaceId: ws, attempt: 1, maxAttempts: 5 },
      ),
    ).rejects.toBeInstanceOf(PermanentJobError);
    const [j] = await rows(jobId);
    expect(j).toMatchObject({ status: "failed", error: { code: "NO_WEBSITE" } });
  });

  it("keeps retryable provider errors retryable until the last attempt", async () => {
    const { jobId } = await newJob("https://acme.example");
    const olostep = fakeOlostep({
      map: vi.fn(async () => {
        throw new OlostepError("rate limited", 429, "rate_limited", true);
      }),
    });
    const deps = { db: t.db, olostep, log };
    await expect(
      runBusinessResearch(deps, { jobId, workspaceId: ws, attempt: 1, maxAttempts: 2 }),
    ).rejects.toBeInstanceOf(OlostepError);
    expect((await rows(jobId))[0]).toMatchObject({ status: "queued" });
    await expect(
      runBusinessResearch(deps, { jobId, workspaceId: ws, attempt: 2, maxAttempts: 2 }),
    ).rejects.toBeInstanceOf(OlostepError);
    expect((await rows(jobId))[0]).toMatchObject({ status: "failed" });
  });

  it("tolerates individual page failures", async () => {
    const { jobId } = await newJob("https://acme.example");
    const base = fakeOlostep();
    const olostep = fakeOlostep({
      scrape: vi.fn(async (input: { url: string }) => {
        if (input.url.endsWith("/about")) throw new OlostepError("bad", 400, "bad_request", false);
        return base.scrape(input);
      }) as ResearchDeps["olostep"]["scrape"],
    });
    const result = await runBusinessResearch(
      { db: t.db, olostep, log },
      { jobId, workspaceId: ws, attempt: 1, maxAttempts: 5 },
    );
    expect(result).toMatchObject({ pagesScraped: 2, pagesFailed: 1 });
  });

  it("rejects jobs from another workspace", async () => {
    const { jobId } = await newJob("https://acme.example");
    await expect(
      runBusinessResearch(
        { db: t.db, olostep: fakeOlostep(), log },
        { jobId, workspaceId: randomUUID(), attempt: 1, maxAttempts: 5 },
      ),
    ).rejects.toMatchObject({ code: "JOB_NOT_FOUND" });
  });
});
