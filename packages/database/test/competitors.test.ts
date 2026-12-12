import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { pgErrorCode } from "../src/errors";
import { createBusiness } from "../src/repositories/businesses";
import {
  addSuggestedCompetitors,
  createCompetitor,
  deleteCompetitor,
  listCompetitorObservations,
  listCompetitors,
  loadDiscoveryTarget,
  requestCompetitorDiscovery,
  updateCompetitor,
} from "../src/repositories/competitors";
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

beforeAll(async () => {
  t = await createTestDatabase();
  owner = await t.signUp("owner@example.com");
  analyst = await t.signUp("analyst@example.com");
  stranger = await t.signUp("stranger@example.com");
  ws = await as(owner, (tx) => createWorkspace(tx, { name: "Acme", slug: "acme" }));
  await t.db.execute(
    sql`insert into public.workspace_members (workspace_id, user_id, role) values (${ws}, ${await t.profileId(analyst)}, 'analyst')`,
  );
  biz = await as(owner, (tx) =>
    createBusiness(
      tx,
      ws,
      { name: "Acme Dental", website: "https://acme.example" },
      { services: [{ name: "Implants" }], locations: [{ city: "Austin" }] },
    ),
  );
});
afterAll(() => t.close());

describe("competitors", () => {
  it("admins manage; analysts read only; strangers see nothing", async () => {
    const id = await as(owner, (tx) =>
      createCompetitor(tx, ws, biz, { name: "Smile Co", domain: "smile.example" }),
    );
    expect(await code(as(analyst, (tx) => createCompetitor(tx, ws, biz, { name: "Other" })))).toBe(
      "42501",
    );
    expect(await as(analyst, (tx) => updateCompetitor(tx, ws, id, { name: "X" }))).toBe(false);
    expect(await as(analyst, (tx) => listCompetitors(tx, biz))).toHaveLength(1);
    expect(await as(stranger, (tx) => listCompetitors(tx, biz))).toHaveLength(0);

    expect(await as(owner, (tx) => updateCompetitor(tx, ws, id, { status: "rejected" }))).toBe(
      true,
    );
    expect(await code(as(owner, (tx) => createCompetitor(tx, ws, biz, { name: "SMILE CO" })))).toBe(
      "23505",
    );
    expect(await as(stranger, (tx) => deleteCompetitor(tx, ws, id))).toBe(false);
    expect(await as(owner, (tx) => deleteCompetitor(tx, ws, id))).toBe(true);
  });

  it("users cannot forge inferred provenance", async () => {
    const res = await code(
      as(owner, (tx) =>
        tx.execute(
          sql`insert into public.competitors (workspace_id, business_id, name, source, created_by)
              values (${ws}, ${biz}, 'Fake', 'inferred', app.current_user_id())`,
        ),
      ),
    );
    expect(res).toBe("42501");
  });

  it("discovery jobs are admin-only and suggestions stay suggested", async () => {
    expect(
      await code(as(analyst, (tx) => requestCompetitorDiscovery(tx, ws, biz, randomUUID()))),
    ).toBe("42501");
    const { jobId, created } = await as(owner, (tx) =>
      requestCompetitorDiscovery(tx, ws, biz, randomUUID()),
    );
    expect(created).toBe(true);

    const target = await loadDiscoveryTarget(t.db, jobId, ws);
    expect(target).toMatchObject({ businessId: biz, services: ["Implants"], cities: ["Austin"] });

    await as(owner, (tx) =>
      createCompetitor(tx, ws, biz, { name: "Known", domain: "known.example" }),
    );
    const added = await addSuggestedCompetitors(t.db, { workspaceId: ws, businessId: biz, jobId }, [
      {
        name: "Bright Teeth",
        website: "https://bright.example",
        domain: "bright.example",
        confidence: 0.6,
        relationshipType: "direct",
        evidence: [{ observationType: "search_result", observationData: { query: "q" } }],
      },
      {
        name: "Known Again",
        website: null,
        domain: "known.example",
        confidence: 0.5,
        relationshipType: "direct",
        evidence: [],
      },
    ]);
    expect(added).toBe(1);
    const rows = await as(analyst, (tx) => listCompetitors(tx, biz));
    const bright = rows.find((r) => r.name === "Bright Teeth");
    expect(bright).toMatchObject({ status: "suggested", source: "inferred" });
    const obs = await as(analyst, (tx) => listCompetitorObservations(tx, [bright!.id]));
    expect(obs).toHaveLength(1);
  });
});
