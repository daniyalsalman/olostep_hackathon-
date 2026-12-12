import { SUPPORTED_LLM_PROVIDERS } from "@avp/shared";
import { z } from "zod";

export const providerIdSchema = z.enum(SUPPORTED_LLM_PROVIDERS);
export const testingModeSchema = z.enum(["model_only", "web_grounded"]);
export const normalizedCitationSchema = z.object({
  url: z.url(),
  title: z.string().max(500).optional(),
  snippet: z.string().max(4_000).optional(),
  startIndex: z.number().int().nonnegative().optional(),
  endIndex: z.number().int().nonnegative().optional(),
});
export const normalizedUsageSchema = z.object({
  inputTokens: z.number().int().nonnegative().optional(),
  outputTokens: z.number().int().nonnegative().optional(),
  estimatedCost: z.number().nonnegative().optional(),
});
export const providerErrorSchema = z.object({
  code: z.string().min(1).max(100),
  message: z.string().min(1).max(500),
  retryable: z.boolean(),
});
export const normalizedLLMResponseSchema = z.object({
  provider: providerIdSchema,
  model: z.string().min(1).max(200),
  responseId: z.string().max(500).optional(),
  promptId: z.uuid(),
  answerText: z.string().max(200_000),
  citations: z.array(normalizedCitationSchema).max(500),
  requestedMode: testingModeSchema,
  searchUsed: z.boolean(),
  groundingUsed: z.boolean(),
  usage: normalizedUsageSchema,
  latencyMs: z.number().int().nonnegative(),
  status: z.enum(["success", "partial", "failed"]),
  error: providerErrorSchema.optional(),
  metadata: z.record(z.string(), z.unknown()),
});
export const providerCapabilitiesSchema = z.object({
  provider: providerIdSchema,
  standardGeneration: z.literal(true),
  webSearch: z.boolean(),
  grounding: z.boolean(),
  citations: z.boolean(),
  structuredOutput: z.boolean(),
  usageMetadata: z.boolean(),
  modelSelection: z.literal(true),
  geographicContext: z.boolean(),
  repeatedRequests: z.literal(true),
});
export const generateAnswerInputSchema = z.object({
  promptId: z.uuid(),
  promptText: z.string().min(3).max(20_000),
  mode: testingModeSchema,
  model: z.string().min(1).max(200).optional(),
  geographicContext: z
    .object({ city: z.string().max(200).optional(), country: z.string().length(2).optional() })
    .optional(),
  timeoutMs: z.number().int().min(1_000).max(120_000).default(45_000),
});
export type ProviderId = z.infer<typeof providerIdSchema>;
export type TestingMode = z.infer<typeof testingModeSchema>;
export type NormalizedCitation = z.infer<typeof normalizedCitationSchema>;
export type NormalizedUsage = z.infer<typeof normalizedUsageSchema>;
export type ProviderError = z.infer<typeof providerErrorSchema>;
export type NormalizedLLMResponse = z.infer<typeof normalizedLLMResponseSchema>;
export type ProviderCapabilities = z.infer<typeof providerCapabilitiesSchema>;
export type GenerateAnswerInput = z.input<typeof generateAnswerInputSchema>;
export interface LLMProvider {
  readonly id: ProviderId;
  getCapabilities(): Promise<ProviderCapabilities>;
  generateAnswer(input: GenerateAnswerInput): Promise<NormalizedLLMResponse>;
  normalizeResponse(response: unknown, input: GenerateAnswerInput): NormalizedLLMResponse;
}
export class ProviderRequestError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly retryable: boolean,
  ) {
    super(message);
    this.name = "ProviderRequestError";
  }
}
