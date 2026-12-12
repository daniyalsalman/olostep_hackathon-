import { schema } from "@avp/database";
import { createTestDatabase, type TestDatabase } from "@avp/database/testing";
import type { Enqueue } from "@avp/queue";
import {
  ApiError,
  createBusinessSchema,
  createCompetitorSchema,
  updateCompetitorSchema,
} from "@avp/validation";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createWorkspaceBusiness } from "../businesses/service";
import { createWorkspaceForUser, type RequestContext } from "../workspaces/service";
import {
  addCompetitor,
  editCompetitor,
  getBusinessCompetitors,
  removeCompetitor,
  startCompetitorDiscovery,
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
  biz = (await createWorkspaceBusiness(
    owner,
    ws,
    createBusinessSchema.parse({ name: "Acme", website: "acme.example" }),
  ))!.id;
});
afterAll(() => t.close());

describe("competitor service", () => {
  it("adds, edits and removes competitors with role checks", async () => {
    const input = createCompetitorSchema.parse({ name: "Smile", website: "www.Smile.com/about" });
    const created = await addCompetitor(owner, ws, biz, input);
    expect(created).toMatchObject({ name: "Smile", domain: "smile.com", status: "approved" });
    expect(await code(addCompetitor(owner, ws, biz, { ...input, name: "Other" }))).toBe("CONFLICT");
    expect(await code(addCompetitor(viewer, ws, biz, input))).toBe("FORBIDDEN");
    expect(await code(getBusinessCompetitors(outsider, ws, biz))).toBe("RESOURCE_NOT_FOUND");

    const listed = await getBusinessCompetitors(viewer, ws, biz);
    expect(listed.competitors).toHaveLength(1);

    const edited = await editCompetitor(
      owner,
      ws,
      created!.id,
      updateCompetitorSchema.parse({ website: "smile.co" }),
    );
    expect(edited).toMatchObject({ domain: "smile.co" });
    expect(await code(editCompetitor(owner, ws, "nope", { status: "approved" }))).toBe(
      "RESOURCE_NOT_FOUND",
    );
    await removeCompetitor(owner, ws, created!.id);
    expect(await code(removeCompetitor(owner, ws, created!.id))).toBe("RESOURCE_NOT_FOUND");
  });

  it("starts discovery once and enqueues by job id", async () => {
    expect(await code(startCompetitorDiscovery(owner, null, ws, biz))).toBe("SERVICE_UNAVAILABLE");
    const enqueue = vi.fn<Enqueue>(async () => undefined);
    const first = await startCompetitorDiscovery(owner, enqueue, ws, biz);
    const second = await startCompetitorDiscovery(owner, enqueue, ws, biz);
    expect(second.jobId).toBe(first.jobId);
    expect(enqueue).toHaveBeenCalledWith(
      "external-research",
      expect.objectContaining({ jobId: first.jobId, workspaceId: ws }),
    );
    expect(await code(startCompetitorDiscovery(viewer, enqueue, ws, biz))).toBe("FORBIDDEN");
    expect((await getBusinessCompetitors(viewer, ws, biz)).jobs).toHaveLength(1);
  });
});
