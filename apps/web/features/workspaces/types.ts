import type { WorkspaceRole } from "@avp/shared";

/** JSON shapes returned by /api/v1 (dates are ISO strings on the wire). */
export interface WorkspaceSummaryDto {
  id: string;
  name: string;
  slug: string;
  role: WorkspaceRole;
  createdAt: string;
}

export interface WorkspaceDetailDto extends WorkspaceSummaryDto {
  updatedAt: string;
}

export interface MemberDto {
  id: string;
  userId: string;
  email: string;
  displayName: string | null;
  role: WorkspaceRole;
  status: "active" | "suspended";
  joinedAt: string;
}

export interface ProfileDto {
  id: string;
  email: string;
  displayName: string | null;
}
