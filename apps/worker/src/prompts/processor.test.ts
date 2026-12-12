import {
  createBusiness,
  createWorkspace,
  listPrompts,
  requestPromptGeneration,
  withUserContext,
} from "@avp/database";
import { createTestDatabase, type TestDatabase } from "@avp/database/testing";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { PermanentJobError } from "../jobs/errors";
import { runPromptGeneration, type PromptGenerationDeps } from "./processor";

let t: TestDatabase;
let owner: string;
let ws: string;
const log = {
  info: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
} as unknown as PromptGenerationDeps["log"];
const as = <T>(fn: Parameters<typeof withUserContext<T>>[2]) =>
  withUserContext(t.db, { authUserId: owner }, fn);

beforeAll(async () => {
  t = await createTestDatabase();
  owner = await t.signUp("owner@example.com");
  ws = await as((tx) => createWorkspace(tx, { name: "Acme", slug: "acme" }));
});
afterAll(() => t.close());

const input = (jobId: string) => ({ jobId, workspaceId: ws, attempt: 1, maxAttempts: 3 });

describe("prompt generation processor", () => {
  it("stores drafts once and skips completed jobs", async () => {
    const { biz, jobId } = await as(async (tx) => {
      const biz = await createBusiness(
        tx,
        ws,
        { name: "Acme Dental", category: "Dentist" },
        { services: [{ name: "Implants" }], locations: [{ city: "Austin" }] },
      );
      return { biz, ...(await requestPromptGeneration(tx, ws, biz, randomUUID())) };
    });
    const res = await runPromptGeneration({ db: t.db, log }, input(jobId));
    expect(res.skipped).toBe(false);
    const drafts = await as((tx) => listPrompts(tx, biz, "draft"));
    expect(drafts.length).toBeGreaterThan(5);
    expect(drafts.every((p) => p.generationMethod === "template")).toBe(true);
    expect(await runPromptGeneration({ db: t.db, log }, input(jobId))).toEqual({ skipped: true });

    const second = await as((tx) => requestPromptGeneration(tx, ws, biz, randomUUID()));
    const again = await runPromptGeneration({ db: t.db, log }, input(second.jobId));
    expect(again).toMatchObject({ added: 0 });
  });

  it("fails permanently for unknown jobs", async () => {
    await expect(
      runPromptGeneration({ db: t.db, log }, input(randomUUID())),
    ).rejects.toBeInstanceOf(PermanentJobError);
  });
});
