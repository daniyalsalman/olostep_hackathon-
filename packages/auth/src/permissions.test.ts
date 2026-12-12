import { WORKSPACE_ROLES } from "@avp/shared";
import { describe, expect, it } from "vitest";
import {
  assertCan,
  can,
  canAssignRole,
  canManageMember,
  ForbiddenError,
  PERMISSIONS,
  ROLE_PERMISSIONS,
  roleAtLeast,
} from "./permissions";

describe("role permissions", () => {
  it("is cumulative: each role holds every permission of the roles below it", () => {
    const ordered = ["viewer", "analyst", "admin", "owner"] as const;
    for (let i = 1; i < ordered.length; i++) {
      for (const p of ROLE_PERMISSIONS[ordered[i - 1]!]) {
        expect(can(ordered[i]!, p), `${ordered[i]} should have ${p}`).toBe(true);
      }
    }
  });

  it("gives the owner every permission", () => {
    for (const p of PERMISSIONS) expect(can("owner", p)).toBe(true);
  });

  it("keeps viewers read-only", () => {
    for (const p of ROLE_PERMISSIONS.viewer) expect(p.endsWith(":read")).toBe(true);
  });

  it("matches spec 2.2 for key boundaries", () => {
    expect(can("analyst", "prompts:manage")).toBe(true);
    expect(can("analyst", "reports:generate")).toBe(true);
    expect(can("analyst", "monitoring:manage")).toBe(false);
    expect(can("admin", "members:manage")).toBe(true);
    expect(can("admin", "workspace:transfer_ownership")).toBe(false);
    expect(can("admin", "billing:manage")).toBe(false);
    expect(can("owner", "integrations:manage")).toBe(true);
  });

  it("assertCan throws a typed ForbiddenError", () => {
    expect(() => assertCan("viewer", "businesses:manage")).toThrow(ForbiddenError);
    expect(() => assertCan("admin", "businesses:manage")).not.toThrow();
  });
});

describe("member management", () => {
  it("never assigns ownership", () => {
    for (const actor of WORKSPACE_ROLES) expect(canAssignRole(actor, "owner")).toBe(false);
  });

  it("lets admins assign admin, analyst and viewer but not analysts", () => {
    expect(canAssignRole("admin", "admin")).toBe(true);
    expect(canAssignRole("admin", "viewer")).toBe(true);
    expect(canAssignRole("analyst", "viewer")).toBe(false);
  });

  it("never lets anyone manage the owner membership", () => {
    for (const actor of WORKSPACE_ROLES) expect(canManageMember(actor, "owner")).toBe(false);
    expect(canManageMember("admin", "analyst")).toBe(true);
    expect(canManageMember("viewer", "viewer")).toBe(false);
  });

  it("orders roles", () => {
    expect(roleAtLeast("admin", "analyst")).toBe(true);
    expect(roleAtLeast("viewer", "analyst")).toBe(false);
  });
});
