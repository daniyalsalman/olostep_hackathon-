import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { pgErrorCode } from "../src/errors";
import { createBusiness, softDeleteBusiness } from "../src/repositories/businesses";
import {
  addInferredIdentifiers,
  listCrawledPages,
  listDiscoveredUrls,
  listResearchJobs,
  loadResearchTarget,
  requestBusinessResearch,
  upsertDiscoveredUrls,
} from "../src/repositories/research";
import { createWorkspace } from "../src/repositories/workspaces";
import { withUserContext } from "../src/rls";
import { createTestDatabase, type TestDatabase } from "./harness";

let t: TestDatabase;
let owner: string;
let viewer: string;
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

beforeAll(async () => {
  t = await createTestDatabase();
  owner = await t.signUp("owner@example.com");
  viewer = await t.signUp("viewer@example.com");
  stranger = await t.signUp("stranger@example.com");
  ws = await as(owner, (tx) => createWorkspace(tx, { name: "Acme", slug: "acme" }));
  await t.db.execute(
    sql`insert into public.workspace_members (workspace_id, user_id, role) values (${ws}, ${await t.profileId(viewer)}, 'viewer')`,
  );
  biz = await as(owner, (tx) =>
    createBusiness(tx, ws, { name: "Acme Dental", website: "https://acme.example" }, {}),
  );
});
afterAll(() => t.close());

describe("business research requests", () => {
  it("requires analyst or above", async () => {
    expect(await code(as(viewer, (tx) => requestBusinessResearch(tx, ws, biz, randomUUID())))).toBe(
      "42501",
    );
    expect(
      await code(as(stranger, (tx) => requestBusinessResearch(tx, ws, biz, randomUUID()))),
    ).toBe("42501");
  });

  it("creates a job and reuses it while in flight", async () => {
    const first = await as(owner, (tx) => requestBusinessResearch(tx, ws, biz, randomUUID()));
    expect(first.created).toBe(true);
    const second = await as(owner, (tx) => requestBusinessResearch(tx, ws, biz, randomUUID()));
    expect(second).toEqual({ jobId: first.jobId, created: false });

    const target = await loadResearchTarget(t.db, first.jobId, ws);
    expect(target).toMatchObject({ businessId: biz, website: "https://acme.example" });
    expect(await loadResearchTarget(t.db, first.jobId, randomUUID())).toBeNull();
  });

  it("members read research data; strangers see nothing", async () => {
    const [job] = await as(viewer, (tx) => listResearchJobs(tx, biz));
    expect(job?.status).toBe("queued");
    await upsertDiscoveredUrls(
      t.db,
      { workspaceId: ws, businessId: biz, jobId: job!.id },
      ["https://acme.example/", "https://acme.example/about", "https://acme.example/about"],
      "map",
    );
    expect(await as(viewer, (tx) => listDiscoveredUrls(tx, biz))).toHaveLength(2);
    expect(await as(stranger, (tx) => listDiscoveredUrls(tx, biz))).toHaveLength(0);
    expect(await as(stranger, (tx) => listResearchJobs(tx, biz))).toHaveLength(0);
    expect(await as(stranger, (tx) => listCrawledPages(tx, biz))).toHaveLength(0);
    // Members cannot write research data directly.
    expect(
      await code(
        as(owner, (tx) =>
          tx.execute(
            sql`insert into public.discovered_urls (workspace_id, business_id, url, discovered_via) values (${ws}, ${biz}, 'https://x.example', 'map')`,
          ),
        ),
      ),
    ).toBe("42501");
  });

  it("inferred identifiers never duplicate existing ones", async () => {
    const target = { workspaceId: ws, businessId: biz };
    const item = {
      identifierType: "social" as const,
      identifierValue: "https://linkedin.com/company/acme",
      confidence: 0.8,
    };
    expect(await addInferredIdentifiers(t.db, target, [item])).toBe(1);
    expect(await addInferredIdentifiers(t.db, target, [item])).toBe(0);
  });

  it("rejects deleted businesses", async () => {
    const other = await as(owner, (tx) => createBusiness(tx, ws, { name: "Gone" }, {}));
    await as(owner, (tx) => softDeleteBusiness(tx, ws, other));
    expect(
      await code(as(owner, (tx) => requestBusinessResearch(tx, ws, other, randomUUID()))),
    ).toBe("P0002");
  });
});
