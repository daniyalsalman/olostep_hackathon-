import { PROMPT_COHORTS, SUPPORTED_LLM_PROVIDERS, TESTING_MODES } from "@avp/shared";
import { z } from "zod";

/** Segment filters. Modes and cohorts are never merged (methodology), so each has one value. */
export const visibilityQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(365).default(90),
  mode: z.enum(TESTING_MODES).optional(),
  cohort: z.enum(PROMPT_COHORTS).optional(),
  provider: z.enum(SUPPORTED_LLM_PROVIDERS).optional(),
  runId: z.uuid().optional(),
});
export type VisibilityQuery = z.infer<typeof visibilityQuerySchema>;
