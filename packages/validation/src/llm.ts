import { SUPPORTED_LLM_PROVIDERS, TESTING_MODES } from "@avp/shared";
import { z } from "zod";

const unique = <T extends string>(values: T[]) => new Set(values).size === values.length;

export const requestPromptObservationsSchema = z
  .object({
    promptIds: z.array(z.uuid()).min(1).max(30).refine(unique, "Prompt IDs must be unique."),
    providers: z
      .array(z.enum(SUPPORTED_LLM_PROVIDERS))
      .min(1)
      .max(SUPPORTED_LLM_PROVIDERS.length)
      .refine(unique, "Providers must be unique."),
    modes: z
      .array(z.enum(TESTING_MODES))
      .min(1)
      .max(TESTING_MODES.length)
      .refine(unique, "Modes must be unique."),
    /** Reuse this UUID when retrying the same user action; a new UUID starts a new observation run. */
    idempotencyKey: z.uuid(),
  })
  .refine(
    (request) => request.promptIds.length * request.providers.length * request.modes.length <= 60,
    "A request may include at most 60 provider observations.",
  );
export type RequestPromptObservationsInput = z.infer<typeof requestPromptObservationsSchema>;
