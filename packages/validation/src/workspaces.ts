import { WORKSPACE_ROLES } from "@avp/shared";
import { z } from "zod";

/** Same rule as the database CHECK constraint workspaces_slug_format. */
export const WORKSPACE_SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{1,46}[a-z0-9]$/;

export const workspaceNameSchema = z.string().trim().min(1).max(100);
export const workspaceSlugSchema = z
  .string()
  .trim()
  .regex(WORKSPACE_SLUG_PATTERN, "Use 3-48 lowercase letters, digits or hyphens.");

/** Derives a valid slug candidate from a name ("Alice's Dental Clinic!" -> "alice-s-dental-clinic"). */
export function slugify(name: string): string {
  const base = name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48)
    .replace(/-+$/g, "");
  return base.length >= 3 ? base : `${base || "workspace"}-ws`.slice(0, 48);
}

export const createWorkspaceSchema = z.object({
  name: workspaceNameSchema,
  slug: workspaceSlugSchema.optional(),
});
export type CreateWorkspaceInput = z.infer<typeof createWorkspaceSchema>;

export const updateWorkspaceSchema = z
  .object({ name: workspaceNameSchema, slug: workspaceSlugSchema })
  .partial()
  .refine((v) => v.name !== undefined || v.slug !== undefined, "Provide name or slug.");
export type UpdateWorkspaceInput = z.infer<typeof updateWorkspaceSchema>;

export const inviteMemberSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  role: z.enum(WORKSPACE_ROLES).exclude(["owner"]),
});
export type InviteMemberInput = z.infer<typeof inviteMemberSchema>;

export const updateProfileSchema = z.object({
  displayName: z.string().trim().min(1).max(100).nullable(),
});
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
