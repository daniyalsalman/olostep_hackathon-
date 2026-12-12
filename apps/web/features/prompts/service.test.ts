import { schema } from "@avp/database";
import { eq } from "drizzle-orm";
import { createTestDatabase, type TestDatabase } from "@avp/database/testing";
import type { Enqueue } from "@avp/queue";
import {
  ApiError,
  createBusinessSchema,
  createPromptSchema,
  promptStatusBatchSchema,
  requestPromptObservationsSchema,
  updatePromptSchema,
} from "@avp/validation";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createWorkspaceBusiness } from "../businesses/service";
import { createWorkspaceForUser, type RequestContext } from "../workspaces/service";
import {
  addPrompt,
  changePromptStatus,
  editPrompt,
  getBusinessPrompts,
  getPromptObservations,
  removePrompt,
  startPromptGeneration,
  startPromptObservations,
} from "./service";

let t: TestDatabase;
let owner: RequestContext;
let viewer: RequestContext;
let outsider: RequestContext;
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
  outsider = ctx(await t.signUp("outsider@example.com"));
  ws = (await createWorkspaceForUser(owner, { name: "Agency" })).id;
  await t.db
    .insert(schema.workspaceMembers)
    .values({ workspaceId: ws, userId: await t.profileId(viewer.authUserId), role: "viewer" });
  biz = (await createWorkspaceBusiness(owner, ws, createBusinessSchema.parse({ name: "Acme" })))!
    .id;
});
afterAll(() => t.close());

const prompt = (text: string, extra: object = {}) =>
  createPromptSchema.parse({ text, category: "discovery", cohort: "non_branded", ...extra });

describe("prompt service", () => {
  it("manages prompts with role checks and duplicate detection", async () => {
    const p = await addPrompt(owner, ws, biz, prompt("Best dentist in Austin", { country: "us" }));
    expect(p).toMatchObject({ status: "approved", country: "US", generationMethod: "manual" });
    expect(await code(addPrompt(owner, ws, biz, prompt("best dentist in austin")))).toBe(
      "CONFLICT",
    );
    expect(await code(addPrompt(viewer, ws, biz, prompt("Other prompt")))).toBe("FORBIDDEN");
    expect(await code(getBusinessPrompts(outsider, ws, biz))).toBe("RESOURCE_NOT_FOUND");

    const edited = await editPrompt(
      owner,
      ws,
      p!.id,
      updatePromptSchema.parse({ text: "Top dentist in Austin" }),
    );
    expect(edited).toMatchObject({ promptVersion: 2 });

    const draft = await addPrompt(owner, ws, biz, prompt("Cheap dentist", { status: "draft" }));
    expect((await getBusinessPrompts(viewer, ws, biz, "draft")).prompts).toHaveLength(1);
    const res = await changePromptStatus(
      owner,
      ws,
      biz,
      promptStatusBatchSchema.parse({ promptIds: [draft!.id] }),
    );
    expect(res.updated).toBe(1);
    expect((await getBusinessPrompts(viewer, ws, biz, "approved")).prompts).toHaveLength(2);

    await removePrompt(owner, ws, draft!.id);
    expect(await code(removePrompt(owner, ws, draft!.id))).toBe("RESOURCE_NOT_FOUND");
  });

  it("starts generation once and enqueues on the prompt queue", async () => {
    expect(await code(startPromptGeneration(owner, null, ws, biz))).toBe("SERVICE_UNAVAILABLE");
    const enqueue = vi.fn<Enqueue>(async () => undefined);
    const a = await startPromptGeneration(owner, enqueue, ws, biz);
    const b = await startPromptGeneration(owner, enqueue, ws, biz);
    expect(b.jobId).toBe(a.jobId);
    expect(enqueue).toHaveBeenCalledWith(
      "prompt-intelligence",
      expect.objectContaining({ jobId: a.jobId }),
    );
    expect(await code(startPromptGeneration(viewer, enqueue, ws, biz))).toBe("FORBIDDEN");
  });

  it("requests provider observations for approved prompts with an ID-only job payload", async () => {
    const promptRow = await addPrompt(owner, ws, biz, prompt("Best dentist in Austin"));
    const input = requestPromptObservationsSchema.parse({
      promptIds: [promptRow!.id],
      providers: ["openai", "gemini"],
      modes: ["model_only", "web_grounded"],
      idempotencyKey: "00000000-0000-4000-8000-000000000001",
    });
    const enqueue = vi.fn<Enqueue>(async () => undefined);
    expect(await code(startPromptObservations(owner, null, ws, biz, input))).toBe(
      "SERVICE_UNAVAILABLE",
    );
    const first = await startPromptObservations(owner, enqueue, ws, biz, input);
    const retry = await startPromptObservations(owner, enqueue, ws, biz, input);
    expect(first.created).toBe(true);
    expect(retry).toEqual({ ...first, created: false });
    expect(enqueue).toHaveBeenLastCalledWith(
      "llm-monitoring",
      expect.objectContaining({ jobId: first.jobId, workspaceId: ws }),
    );
    const [storedJob] = await t.db
      .select()
      .from(schema.jobs)
      .where(eq(schema.jobs.id, first.jobId));
    expect(storedJob?.inputMetadata).toEqual({
      promptIds: [promptRow!.id],
      providers: ["openai", "gemini"],
      modes: ["model_only", "web_grounded"],
    });
    const visible = await getPromptObservations(viewer, ws, biz);
    expect(visible.observations).toHaveLength(0);
    expect(visible.jobs).toHaveLength(1);
    expect(await code(startPromptObservations(viewer, enqueue, ws, biz, input))).toBe("FORBIDDEN");
    expect(await code(getPromptObservations(outsider, ws, biz))).toBe("RESOURCE_NOT_FOUND");
  });
});
