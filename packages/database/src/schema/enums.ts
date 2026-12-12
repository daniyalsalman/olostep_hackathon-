import { WORKSPACE_ROLES } from "@avp/shared";
import { pgEnum } from "drizzle-orm/pg-core";

// Database enums are generated from the shared vocabulary so the two cannot drift.
export const workspaceRole = pgEnum("workspace_role", WORKSPACE_ROLES);
export const memberStatus = pgEnum("member_status", ["active", "suspended"]);
