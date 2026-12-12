import { PROMPT_CATEGORIES, PROMPT_COHORTS } from "@avp/shared";
import { z } from "zod";

export const PROMPT_STATUSES = ["draft", "approved", "paused", "rejected", "archived"] as const;

const nullableText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .transform((v) => (v ? v : null));

const fields = {
  text: z.string().trim().min(3).max(500),
  category: z.enum(PROMPT_CATEGORIES),
  cohort: z.enum(PROMPT_COHORTS),
  intent: nullableText(60),
  language: z
    .string()
    .trim()
    .regex(/^[a-z]{2}(-[A-Z]{2})?$/, "Use a language code like en or en-US"),
  country: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2}$/, "Use a two-letter country code")
    .nullable(),
  location: nullableText(120),
  serviceName: nullableText(200),
  priority: z.number().int().min(0).max(100),
};

export const createPromptSchema = z.object({
  ...fields,
  intent: fields.intent.optional(),
  language: fields.language.default("en"),
  country: fields.country.optional(),
  location: fields.location.optional(),
  serviceName: fields.serviceName.optional(),
  priority: fields.priority.default(50),
  /** Manual prompts are approved immediately unless saved as a draft. */
  status: z.enum(["approved", "draft"]).default("approved"),
});
export type CreatePromptInput = z.infer<typeof createPromptSchema>;

export const updatePromptSchema = z
  .object({
    text: fields.text.optional(),
    category: fields.category.optional(),
    cohort: fields.cohort.optional(),
    intent: fields.intent.optional(),
    language: fields.language.optional(),
    country: fields.country.optional(),
    location: fields.location.optional(),
    serviceName: fields.serviceName.optional(),
    priority: fields.priority.optional(),
    status: z.enum(PROMPT_STATUSES).optional(),
  })
  .refine((v) => Object.values(v).some((x) => x !== undefined), "Provide at least one field.");
export type UpdatePromptInput = z.infer<typeof updatePromptSchema>;

/** Bulk lifecycle change, e.g. approve a batch of generated drafts. */
export const promptStatusBatchSchema = z.object({
  promptIds: z.array(z.uuid()).min(1).max(200),
  status: z.enum(["approved", "rejected", "paused", "archived"]).default("approved"),
});
export type PromptStatusBatchInput = z.infer<typeof promptStatusBatchSchema>;

export const promptListQuerySchema = z.object({
  status: z.enum(PROMPT_STATUSES).optional(),
});
