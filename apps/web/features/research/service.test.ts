import { schema } from "@avp/database";
import { createTestDatabase, type TestDatabase } from "@avp/database/testing";
import type { Enqueue } from "@avp/queue";
import { ApiError, createBusinessSchema } from "@avp/validation";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createWorkspaceBusiness } from "../businesses/service";
import { createWorkspaceForUser, type RequestContext } from "../workspaces/service";
import { getBusinessResearch, startBusinessResearch } from "./service";

let t: TestDatabase;
let owner: RequestContext;
let viewer: RequestContext;
let outsider: RequestContext;
let ws: string;
let biz: string;
let noSite: string;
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
  biz = (await createWorkspaceBusiness(
    owner,
    ws,
    createBusinessSchema.parse({ name: "Acme", website: "acme.example" }),
  ))!.id;
  noSite = (await createWorkspaceBusiness(owner, ws, createBusinessSchema.parse({ name: "B" })))!
    .id;
});
afterAll(() => t.close());

describe("business research", () => {
  it("requires a configured queue", async () => {
    expect(await code(startBusinessResearch(owner, null, ws, biz))).toBe("SERVICE_UNAVAILABLE");
  });

  it("enforces permissions and website presence", async () => {
    const enqueue = vi.fn<Enqueue>(async () => undefined);
    expect(await code(startBusinessResearch(viewer, enqueue, ws, biz))).toBe("FORBIDDEN");
    expect(await code(startBusinessResearch(outsider, enqueue, ws, biz))).toBe(
      "RESOURCE_NOT_FOUND",
    );
    expect(await code(startBusinessResearch(owner, enqueue, ws, noSite))).toBe("VALIDATION_FAILED");
    expect(await code(startBusinessResearch(owner, enqueue, ws, "nope"))).toBe(
      "RESOURCE_NOT_FOUND",
    );
    expect(enqueue).not.toHaveBeenCalled();
  });

  it("creates a job, enqueues IDs only and reuses in-flight jobs", async () => {
    const enqueue = vi.fn<Enqueue>(async () => undefined);
    const first = await startBusinessResearch(owner, enqueue, ws, biz);
    const second = await startBusinessResearch(owner, enqueue, ws, biz);
    expect(first.created).toBe(true);
    expect(second).toEqual({ jobId: first.jobId, created: false });
    expect(enqueue).toHaveBeenCalledTimes(2);
    const [queue, payload] = enqueue.mock.calls[0]!;
    expect(queue).toBe("business-research");
    expect(Object.keys(payload).sort()).toEqual(
      ["correlationId", "jobId", "requestedAt", "workspaceId"].sort(),
    );

    const research = await getBusinessResearch(viewer, ws, biz);
    expect(research.jobs).toMatchObject([{ id: first.jobId, status: "queued" }]);
    expect(await code(getBusinessResearch(outsider, ws, biz))).toBe("RESOURCE_NOT_FOUND");
  });
});
