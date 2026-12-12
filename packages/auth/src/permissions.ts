import { ROLE_RANK, type WorkspaceRole } from "@avp/shared";

/**
 * Application-level permission model (spec Part 2.2). This is the second layer of defence:
 * PostgreSQL RLS enforces tenant isolation and the coarse role limits; these checks give precise
 * API errors and gate actions that RLS cannot express (e.g. starting a paid monitoring run).
 */
export const PERMISSIONS = [
  "workspace:read",
  "workspace:update",
  "workspace:delete",
  "workspace:transfer_ownership",
  "members:read",
  "members:manage",
  "billing:manage",
  "usage:read",
  "integrations:manage",
  "settings:manage",
  "businesses:read",
  "businesses:manage",
  "research:run",
  "competitors:read",
  "competitors:manage",
  "prompts:read",
  "prompts:manage",
  "monitoring:read",
  "monitoring:manage",
  "monitoring:review",
  "recommendations:read",
  "recommendations:manage",
  "reports:read",
  "reports:generate",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

const VIEWER: readonly Permission[] = [
  "workspace:read",
  "members:read",
  "businesses:read",
  "competitors:read",
  "prompts:read",
  "monitoring:read",
  "recommendations:read",
  "reports:read",
];

const ANALYST: readonly Permission[] = [
  ...VIEWER,
  "prompts:manage",
  "monitoring:review",
  "recommendations:manage",
  "reports:generate",
  "usage:read",
  "research:run",
];

const ADMIN: readonly Permission[] = [
  ...ANALYST,
  "workspace:update",
  "members:manage",
  "settings:manage",
  "businesses:manage",
  "competitors:manage",
  "monitoring:manage",
];

const OWNER: readonly Permission[] = [
  ...ADMIN,
  "workspace:delete",
  "workspace:transfer_ownership",
  "billing:manage",
  "integrations:manage",
];

export const ROLE_PERMISSIONS: Record<WorkspaceRole, ReadonlySet<Permission>> = {
  viewer: new Set(VIEWER),
  analyst: new Set(ANALYST),
  admin: new Set(ADMIN),
  owner: new Set(OWNER),
};

export function can(role: WorkspaceRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].has(permission);
}

export function roleAtLeast(role: WorkspaceRole, minimum: WorkspaceRole): boolean {
  return ROLE_RANK[role] >= ROLE_RANK[minimum];
}

/**
 * Whether `actor` may give someone `target` role (by invitation or role change). Ownership is never
 * assigned this way; it moves only through an explicit transfer.
 */
export function canAssignRole(actor: WorkspaceRole, target: WorkspaceRole): boolean {
  if (target === "owner") return false;
  return can(actor, "members:manage") && ROLE_RANK[actor] >= ROLE_RANK[target];
}

/** Whether `actor` may change or remove a member currently holding `memberRole`. */
export function canManageMember(actor: WorkspaceRole, memberRole: WorkspaceRole): boolean {
  if (memberRole === "owner") return false;
  return can(actor, "members:manage") && ROLE_RANK[actor] >= ROLE_RANK[memberRole];
}

export class ForbiddenError extends Error {
  readonly code = "FORBIDDEN";
  constructor(public readonly permission: Permission) {
    super(`Missing permission: ${permission}`);
    this.name = "ForbiddenError";
  }
}

export function assertCan(role: WorkspaceRole, permission: Permission): void {
  if (!can(role, permission)) throw new ForbiddenError(permission);
}
