import { z } from "zod";
import { websiteSchema } from "./businesses";

export const COMPETITOR_RELATIONSHIPS = [
  "direct",
  "indirect",
  "geographic",
  "product",
  "service",
  "alternative",
] as const;
export const COMPETITOR_STATUSES = ["suggested", "approved", "rejected"] as const;

const aliases = z.array(z.string().trim().min(1).max(200)).max(20);
const description = z
  .string()
  .trim()
  .max(2000)
  .nullable()
  .transform((v) => (v ? v : null));

export const createCompetitorSchema = z.object({
  name: z.string().trim().min(1).max(200),
  website: websiteSchema.nullable().optional(),
  aliases: aliases.default([]),
  description: description.optional(),
  relationshipType: z.enum(COMPETITOR_RELATIONSHIPS).default("direct"),
});
export type CreateCompetitorInput = z.infer<typeof createCompetitorSchema>;

/** PATCH: edit details, or approve / reject a suggested competitor via `status`. */
export const updateCompetitorSchema = z
  .object({
    name: z.string().trim().min(1).max(200).optional(),
    website: websiteSchema.nullable().optional(),
    aliases: aliases.optional(),
    description: description.optional(),
    relationshipType: z.enum(COMPETITOR_RELATIONSHIPS).optional(),
    status: z.enum(COMPETITOR_STATUSES).optional(),
  })
  .refine((v) => Object.values(v).some((x) => x !== undefined), "Provide at least one field.");
export type UpdateCompetitorInput = z.infer<typeof updateCompetitorSchema>;
