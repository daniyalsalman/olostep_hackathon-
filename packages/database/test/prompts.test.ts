import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { pgErrorCode } from "../src/errors";
import { createBusiness } from "../src/repositories/businesses";
import {
  addGeneratedPrompts,
  createPrompt,
  deletePrompt,
  getPrompt,
  listPrompts,
  loadPromptGenerationInput,
  requestPromptGeneration,
  setPromptStatus,
  updatePrompt,
} from "../src/repositories/prompts";
import { createWorkspace } from "../src/repositories/workspaces";
import { withUserContext } from "../src/rls";
import { createTestDatabase, type TestDatabase } from "./harness";

let t: TestDatabase;
let owner: string;
let analyst: string;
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
const base = { category: "discovery" as const, cohort: "non_branded" as const };

beforeAll(async () => {
  t = await createTestDatabase();
  owner = await t.signUp("owner@example.com");
  analyst = await t.signUp("analyst@example.com");
  viewer = await t.signUp("viewer@example.com");
  stranger = await t.signUp("stranger@example.com");
  ws = await as(owner, (tx) => createWorkspace(tx, { name: "Acme", slug: "acme" }));
  for (const [u, role] of [
    [analyst, "analyst"],
    [viewer, "viewer"],
  ] as const) {
    await t.db.execute(
      sql`insert into public.workspace_members (workspace_id, user_id, role) values (${ws}, ${await t.profileId(u)}, ${role})`,
    );
  }
  biz = await as(owner, (tx) =>
    createBusiness(
      tx,
      ws,
      { name: "Acme Dental", country: "US" },
      {
        services: [{ name: "Implants" }],
        locations: [{ city: "Austin" }],
        aliases: [{ alias: "Acme", aliasType: "short" }],
      },
    ),
  );
});
afterAll(() => t.close());

describe("prompts", () => {
  it("analysts manage manual prompts; viewers read; strangers see nothing", async () => {
    const id = await as(analyst, (tx) =>
      createPrompt(tx, ws, biz, { ...base, text: "Best dentist in Austin" }),
    );
    const p = await as(viewer, (tx) => getPrompt(tx, ws, id));
    expect(p).toMatchObject({ status: "approved", generationMethod: "manual", promptVersion: 1 });
    expect(p?.approvedAt).not.toBeNull();
    expect(
      await code(as(viewer, (tx) => createPrompt(tx, ws, biz, { ...base, text: "Other prompt" }))),
    ).toBe("42501");
    expect(await as(stranger, (tx) => listPrompts(tx, biz))).toHaveLength(0);
    expect(
      await code(
        as(analyst, (tx) =>
          createPrompt(tx, ws, biz, { ...base, text: "  best DENTIST   in austin " }),
        ),
      ),
    ).toBe("23505");

    expect(
      await as(analyst, (tx) => updatePrompt(tx, ws, id, { text: "Top dentist in Austin" })),
    ).toBe(true);
    expect((await as(viewer, (tx) => getPrompt(tx, ws, id)))?.promptVersion).toBe(2);
    expect(await as(viewer, (tx) => deletePrompt(tx, ws, id))).toBe(false);
    expect(await as(analyst, (tx) => deletePrompt(tx, ws, id))).toBe(true);
  });

  it("users cannot insert generated prompts", async () => {
    expect(
      await code(
        as(analyst, (tx) =>
          tx.execute(
            sql`insert into public.prompts (workspace_id, business_id, text, category, cohort, generation_method, created_by)
                values (${ws}, ${biz}, 'Forged prompt', 'discovery', 'non_branded', 'template', app.current_user_id())`,
          ),
        ),
      ),
    ).toBe("42501");
  });

  it("generation: job, inputs, drafts, de-duplication and approval", async () => {
    expect(await code(as(viewer, (tx) => requestPromptGeneration(tx, ws, biz, randomUUID())))).toBe(
      "42501",
    );
    const { jobId } = await as(analyst, (tx) => requestPromptGeneration(tx, ws, biz, randomUUID()));
    const input = await loadPromptGenerationInput(t.db, jobId, ws);
    expect(input).toMatchObject({ services: ["Implants"], cities: ["Austin"], aliases: ["Acme"] });

    const gen = {
      ...base,
      intent: "recommendation",
      language: "en",
      country: "US",
      location: "Austin",
      serviceName: "Implants",
      priority: 80,
      priorityFactors: {
        commercialIntent: 1,
        serviceRelevance: 1,
        geographicRelevance: 1,
        discoveryValue: 0.5,
      },
    };
    const target = { workspaceId: ws, businessId: biz, jobId };
    expect(
      await addGeneratedPrompts(
        t.db,
        target,
        [{ ...gen, text: "Best implants in Austin" }],
        "template",
      ),
    ).toBe(1);
    expect(
      await addGeneratedPrompts(
        t.db,
        target,
        [{ ...gen, text: "best implants in Austin" }],
        "template",
      ),
    ).toBe(0);

    const [draft] = await as(viewer, (tx) => listPrompts(tx, biz, "draft"));
    expect(draft).toMatchObject({ status: "draft", generationMethod: "template" });
    const changed = await as(analyst, (tx) => setPromptStatus(tx, biz, [draft!.id], "approved"));
    expect(changed).toEqual([draft!.id]);
    expect((await as(viewer, (tx) => getPrompt(tx, ws, draft!.id)))?.approvedAt).not.toBeNull();
  });
});
