import { describe, expect, it } from "vitest";
import { ApiError, parseInput } from "./api";
import {
  createWorkspaceSchema,
  inviteMemberSchema,
  slugify,
  updateWorkspaceSchema,
  WORKSPACE_SLUG_PATTERN,
} from "./workspaces";

describe("slugify", () => {
  it.each([
    ["Alice's Dental Clinic!", "alice-s-dental-clinic"],
    ["  Café Déjà Vu  ", "cafe-deja-vu"],
    ["AB", "ab-ws"],
    ["!!!", "workspace-ws"],
    ["x".repeat(80), "x".repeat(48)],
  ])("%s -> %s", (input, expected) => {
    expect(slugify(input)).toBe(expected);
    expect(WORKSPACE_SLUG_PATTERN.test(slugify(input))).toBe(true);
  });
});

describe("workspace schemas", () => {
  it("trims names and rejects empty ones", () => {
    expect(createWorkspaceSchema.parse({ name: "  Acme  " })).toEqual({ name: "Acme" });
    expect(() => createWorkspaceSchema.parse({ name: "   " })).toThrow();
  });

  it("rejects invalid slugs", () => {
    expect(() => createWorkspaceSchema.parse({ name: "A", slug: "Not Valid" })).toThrow();
    expect(() => createWorkspaceSchema.parse({ name: "A", slug: "-lead" })).toThrow();
  });

  it("requires at least one field to update", () => {
    expect(() => updateWorkspaceSchema.parse({})).toThrow();
    expect(updateWorkspaceSchema.parse({ name: "New" })).toEqual({ name: "New" });
  });

  it("never allows inviting an owner", () => {
    expect(() => inviteMemberSchema.parse({ email: "a@b.co", role: "owner" })).toThrow();
    expect(inviteMemberSchema.parse({ email: " A@B.co ", role: "viewer" })).toEqual({
      email: "a@b.co",
      role: "viewer",
    });
  });
});

describe("parseInput", () => {
  it("converts failures into VALIDATION_FAILED with field paths", () => {
    try {
      parseInput(createWorkspaceSchema, { name: "" });
      expect.unreachable();
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError);
      const e = err as ApiError;
      expect(e.status).toBe(400);
      expect(e.toBody()).toMatchObject({
        success: false,
        error: { code: "VALIDATION_FAILED", issues: [{ path: "name" }] },
      });
    }
  });
});
