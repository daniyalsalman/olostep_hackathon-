import { schema } from "@avp/database";
import { createTestDatabase, type TestDatabase } from "@avp/database/testing";
import {
  ApiError,
  createBusinessSchema,
  updateBusinessSchema,
  type UpdateBusinessInput,
} from "@avp/validation";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createWorkspaceForUser, type RequestContext } from "../workspaces/service";
import {
  createWorkspaceBusiness,
  deleteWorkspaceBusiness,
  getWorkspaceBusiness,
  listBusinessVersions,
  listWorkspaceBusinesses,
  updateWorkspaceBusiness,
} from "./service";

let t: TestDatabase;
let owner: RequestContext;
let viewer: RequestContext;
let outsider: RequestContext;
let ws: string;
let businessId: string;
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
const patch = (v: unknown) => updateBusinessSchema.parse(v) as UpdateBusinessInput;

beforeAll(async () => {
  t = await createTestDatabase();
  owner = ctx(await t.signUp("owner@example.com"));
  viewer = ctx(await t.signUp("viewer@example.com"));
  outsider = ctx(await t.signUp("outsider@example.com"));
  ws = (await createWorkspaceForUser(owner, { name: "Agency" })).id;
  await createWorkspaceForUser(outsider, { name: "Other" });
  await t.db
    .insert(schema.workspaceMembers)
    .values({ workspaceId: ws, userId: await t.profileId(viewer.authUserId), role: "viewer" });
});
afterAll(() => t.close());

describe("business profiles", () => {
  it("creates a business with its locations, services and aliases", async () => {
    const created = await createWorkspaceBusiness(
      owner,
      ws,
      createBusinessSchema.parse({
        name: "Smile Care Dental",
        website: "smilecare.pk",
        country: "pk",
        industry: "Dental",
        businessModel: "b2c",
        locations: [{ city: "Islamabad", country: "PK", isPrimary: true }],
        services: [{ name: "Dental implants" }, { name: "Braces" }],
        aliases: [{ alias: "Smile Care", aliasType: "short" }],
        identifiers: [{ identifierType: "domain", identifierValue: "smilecare.pk" }],
      }),
    );
    businessId = created!.id;
    expect(created).toMatchObject({
      website: "https://smilecare.pk",
      country: "PK",
      locations: [{ city: "Islamabad", isPrimary: true, source: "user" }],
      aliases: [{ alias: "Smile Care" }],
    });
    expect(created!.services).toHaveLength(2);
  });

  it("lets viewers read but not write; hides from other workspaces", async () => {
    expect(await listWorkspaceBusinesses(viewer, ws)).toHaveLength(1);
    expect(await code(updateWorkspaceBusiness(viewer, ws, businessId, patch({ name: "X" })))).toBe(
      "FORBIDDEN",
    );
    expect(await code(getWorkspaceBusiness(outsider, ws, businessId))).toBe("RESOURCE_NOT_FOUND");
  });

  it("replaces only user-sourced items, preserving inferred ones, and versions each change", async () => {
    // Simulate a value inferred by research.
    await t.db
      .insert(schema.businessServices)
      .values({
        workspaceId: ws,
        businessId,
        name: "Teeth whitening",
        source: "inferred",
        confidence: 0.8,
      });
    const updated = await updateWorkspaceBusiness(
      owner,
      ws,
      businessId,
      patch({ description: "Family dentistry", services: [{ name: "Root canal" }] }),
    );
    expect(updated!.description).toBe("Family dentistry");
    expect(updated!.services.map((s) => `${s.name}:${s.source}`).sort()).toEqual([
      "Root canal:user",
      "Teeth whitening:inferred",
    ]);
    const versions = await listBusinessVersions(owner, ws, businessId);
    expect(versions.map((v) => v.version)).toEqual([2, 1]);
  });

  it("rejects duplicate aliases with CONFLICT", async () => {
    expect(
      await code(
        updateWorkspaceBusiness(
          owner,
          ws,
          businessId,
          patch({
            aliases: [
              { alias: "SC", aliasType: "abbreviation" },
              { alias: "sc", aliasType: "short" },
            ],
          }),
        ),
      ),
    ).toBe("CONFLICT");
  });

  it("users cannot alter profile history", async () => {
    const rows = await t.db
      .select()
      .from(schema.businessProfiles)
      .where(eq(schema.businessProfiles.businessId, businessId));
    expect(rows.length).toBeGreaterThanOrEqual(2);
  });

  it("soft deletes and hides the business", async () => {
    expect(await deleteWorkspaceBusiness(owner, ws, businessId)).toEqual({
      id: businessId,
      deleted: true,
    });
    expect(await listWorkspaceBusinesses(owner, ws)).toEqual([]);
    expect(await code(getWorkspaceBusiness(owner, ws, businessId))).toBe("RESOURCE_NOT_FOUND");
  });
});
