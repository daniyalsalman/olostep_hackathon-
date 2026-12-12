import type { PromptGenerationInput, GeneratedPrompt } from "@avp/database";
import { PROMPT_CATEGORIES, PROMPT_COHORTS } from "@avp/shared";
import type { LLMProvider } from "@avp/llm-providers";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { PermanentJobError, RetryableJobError } from "../jobs/errors";
import { isAcceptablePrompt, MAX_PROMPTS, normalizePromptText, scorePrompt } from "./generate";

const generatedPromptSchema = z.object({
  text: z.string().trim().min(3).max(300),
  category: z.enum(PROMPT_CATEGORIES),
  cohort: z.enum(PROMPT_COHORTS),
  intent: z.string().trim().min(1).max(60),
  location: z.string().trim().max(120).nullable().optional(),
  serviceName: z.string().trim().max(200).nullable().optional(),
});
const generatedPromptsSchema = z.array(generatedPromptSchema).min(1).max(MAX_PROMPTS);

/** Uses a configured provider to draft questions, then validates, de-duplicates and scores them. */
export async function generatePromptsWithLLM(
  input: Omit<PromptGenerationInput, "jobId" | "jobStatus" | "workspaceId">,
  provider: LLMProvider,
): Promise<GeneratedPrompt[]> {
  const promptText = [
    "Write 10 to 20 distinct questions customers could ask an AI assistant when choosing this business.",
    "Return only a JSON array. Each item must have text, category, cohort, intent, location, and serviceName.",
    `category must be one of: ${PROMPT_CATEGORIES.join(", ")}.`,
    `cohort must be one of: ${PROMPT_COHORTS.join(", ")}.`,
    "Use only the services and locations provided. Use null when no specific service or location applies.",
    "Include both branded questions using the business name and non-branded discovery questions.",
    "Do not answer the questions, invent search volume, include phone numbers or use unresolved placeholders.",
    `Business profile: ${JSON.stringify({
      name: input.business.name,
      industry: input.business.industry,
      category: input.business.category,
      country: input.business.country,
      language: input.business.defaultLanguage,
      services: input.services,
      products: input.products,
      locations: [...new Set([...input.cities, ...input.business.serviceAreas])],
      aliases: input.aliases,
      competitors: input.competitors,
    })}`,
  ].join("\n");

  const response = await provider.generateAnswer({
    promptId: randomUUID(),
    promptText,
    mode: "model_only",
  });
  if (response.status === "failed") {
    const code = response.error?.code ?? "PROMPT_PROVIDER_FAILED";
    const message = response.error?.message ?? "Prompt generation provider failed";
    if (response.error?.retryable) throw new RetryableJobError(code, message);
    throw new PermanentJobError(code, message);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(response.answerText);
  } catch {
    throw new PermanentJobError(
      "INVALID_GENERATED_PROMPTS",
      "Provider did not return a JSON prompt list",
    );
  }
  const result = generatedPromptsSchema.safeParse(parsed);
  if (!result.success) {
    throw new PermanentJobError(
      "INVALID_GENERATED_PROMPTS",
      "Provider prompt list failed validation",
    );
  }

  const allowedServices = new Set(
    [...input.services, ...input.products].map((value) => value.toLowerCase()),
  );
  const allowedLocations = new Set(
    [...input.cities, ...input.business.serviceAreas].map((value) => value.toLowerCase()),
  );
  const seen = new Set<string>();
  const generated: GeneratedPrompt[] = [];
  for (const item of result.data) {
    const normalizedText = normalizePromptText(item.text);
    if (!isAcceptablePrompt(item.text) || seen.has(normalizedText)) continue;
    if (item.serviceName && !allowedServices.has(item.serviceName.toLowerCase())) continue;
    if (item.location && !allowedLocations.has(item.location.toLowerCase())) continue;
    seen.add(normalizedText);
    const location = item.location ?? null;
    const serviceName = item.serviceName ?? null;
    const { priority, factors } = scorePrompt({
      category: item.category,
      cohort: item.cohort,
      location,
      serviceName,
    });
    generated.push({
      text: item.text,
      category: item.category,
      cohort: item.cohort,
      intent: item.intent,
      language: input.business.defaultLanguage,
      country: input.business.country,
      location,
      serviceName,
      priority,
      priorityFactors: factors,
    });
    if (generated.length >= MAX_PROMPTS) break;
  }
  if (generated.length === 0) {
    throw new PermanentJobError(
      "NO_VALID_PROMPTS",
      "Provider returned no usable prompts for this profile",
    );
  }
  return generated;
}
