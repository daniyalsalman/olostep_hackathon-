import {
  RECOMMENDATION_STATUSES,
  SENTIMENTS,
  SUPPORTED_LLM_PROVIDERS,
  TESTING_MODES,
} from "@avp/shared";
import { z } from "zod";

const unique = <T>(a: T[]) => new Set(a).size === a.length;

export const monitoringConfigSchema = z.object({
  providers: z
    .array(z.enum(SUPPORTED_LLM_PROVIDERS))
    .min(1)
    .max(3)
    .refine(unique, "Providers must be unique."),
  modes: z.array(z.enum(TESTING_MODES)).min(1).max(2).refine(unique, "Modes must be unique."),
  repetitionCount: z.number().int().min(1).max(5).default(1),
  maxPrompts: z.number().int().min(1).max(100).default(25),
  frequency: z.enum(["manual", "daily", "weekly", "monthly"]).default("manual"),
  enabled: z.boolean().default(true),
  geoCountry: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2}$/, "Use a two-letter country code")
    .nullable()
    .default(null),
  geoCity: z
    .string()
    .trim()
    .max(120)
    .nullable()
    .default(null)
    .transform((v) => (v ? v : null)),
});
export type MonitoringConfigInput = z.infer<typeof monitoringConfigSchema>;

/** The client generates `requestKey` once per click so browser retries reuse the same run. */
export const startMonitoringRunSchema = z.object({ requestKey: z.uuid() });

export const entityCorrectionSchema = z
  .object({
    recommendationStatus: z.enum(RECOMMENDATION_STATUSES).optional(),
    sentiment: z.enum(SENTIMENTS).optional(),
    listPosition: z.number().int().min(1).max(50).nullable().optional(),
  })
  .refine((v) => Object.values(v).some((x) => x !== undefined), "Provide at least one field.");
export type EntityCorrectionInput = z.infer<typeof entityCorrectionSchema>;
