import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import {
  generateAnswerInputSchema,
  normalizedLLMResponseSchema,
  type GenerateAnswerInput,
  type LLMProvider,
  type NormalizedLLMResponse,
  type ProviderCapabilities,
} from "./contracts";
import { classifyProviderError, failureResponse, uniqueCitations } from "./utils";

const rawSchema = z.object({
  id: z.string().optional(),
  model: z.string().optional(),
  output_text: z.string().optional(),
  steps: z.array(z.unknown()).optional(),
  usage: z
    .object({
      input_tokens: z.number().int().nonnegative().optional(),
      output_tokens: z.number().int().nonnegative().optional(),
    })
    .optional(),
});
const stepSchema = z.object({ type: z.string(), content: z.array(z.unknown()).optional() });
const citationSchema = z.object({
  type: z.literal("url_citation"),
  url: z.url(),
  title: z.string().optional(),
  start_index: z.number().int().nonnegative().optional(),
  end_index: z.number().int().nonnegative().optional(),
});

export class GeminiProvider implements LLMProvider {
  readonly id = "gemini" as const;
  private readonly client: GoogleGenAI;

  constructor(
    apiKey: string,
    private readonly defaultModel: string,
  ) {
    this.client = new GoogleGenAI({ apiKey });
  }

  async getCapabilities(): Promise<ProviderCapabilities> {
    return {
      provider: this.id,
      standardGeneration: true,
      webSearch: true,
      grounding: true,
      citations: true,
      structuredOutput: true,
      usageMetadata: true,
      modelSelection: true,
      geographicContext: false,
      repeatedRequests: true,
    };
  }

  async generateAnswer(input: GenerateAnswerInput): Promise<NormalizedLLMResponse> {
    const parsed = generateAnswerInputSchema.parse(input);
    const started = Date.now();
    try {
      const response = await this.client.interactions.create(
        {
          model: parsed.model ?? this.defaultModel,
          input: parsed.promptText,
          ...(parsed.mode === "web_grounded"
            ? { tools: [{ type: "google_search" as const }] }
            : {}),
        },
        { timeout: parsed.timeoutMs },
      );
      return this.normalizeResponse(response, parsed, Date.now() - started);
    } catch (error) {
      return failureResponse(
        this.id,
        parsed.promptId,
        parsed.mode,
        classifyProviderError(error),
        parsed.model ?? this.defaultModel,
        Date.now() - started,
      );
    }
  }

  normalizeResponse(
    response: unknown,
    input: GenerateAnswerInput,
    latencyMs = 0,
  ): NormalizedLLMResponse {
    const raw = rawSchema.parse(response);
    const answerParts: string[] = raw.output_text ? [raw.output_text] : [];
    const citations: Array<{
      url: string;
      title?: string;
      startIndex?: number;
      endIndex?: number;
    }> = [];
    let searchUsed = false;
    for (const value of raw.steps ?? []) {
      const step = stepSchema.safeParse(value);
      if (!step.success) continue;
      if (step.data.type === "google_search_call" || step.data.type === "google_search_result")
        searchUsed = true;
      if (step.data.type !== "model_output") continue;
      for (const content of step.data.content ?? []) {
        const parsed = z
          .object({ text: z.string().optional(), annotations: z.array(z.unknown()).optional() })
          .safeParse(content);
        if (!parsed.success) continue;
        if (parsed.data.text && answerParts.length === 0) answerParts.push(parsed.data.text);
        for (const valueCitation of parsed.data.annotations ?? []) {
          const citation = citationSchema.safeParse(valueCitation);
          if (citation.success)
            citations.push({
              url: citation.data.url,
              ...(citation.data.title ? { title: citation.data.title } : {}),
              ...(citation.data.start_index !== undefined
                ? { startIndex: citation.data.start_index }
                : {}),
              ...(citation.data.end_index !== undefined
                ? { endIndex: citation.data.end_index }
                : {}),
            });
        }
      }
    }
    if (answerParts.length === 0 && raw.steps) {
      for (const value of raw.steps) {
        const step = stepSchema.safeParse(value);
        if (!step.success || step.data.type !== "model_output") continue;
        for (const content of step.data.content ?? []) {
          const parsed = z.object({ text: z.string().optional() }).safeParse(content);
          if (parsed.success && parsed.data.text) answerParts.push(parsed.data.text);
        }
      }
    }
    return normalizedLLMResponseSchema.parse({
      provider: this.id,
      model: raw.model ?? this.defaultModel,
      ...(raw.id ? { responseId: raw.id } : {}),
      promptId: input.promptId,
      answerText: answerParts.join("\n"),
      citations: uniqueCitations(citations),
      requestedMode: input.mode,
      searchUsed,
      groundingUsed: searchUsed,
      usage: {
        ...(raw.usage?.input_tokens !== undefined ? { inputTokens: raw.usage.input_tokens } : {}),
        ...(raw.usage?.output_tokens !== undefined
          ? { outputTokens: raw.usage.output_tokens }
          : {}),
      },
      latencyMs,
      status: answerParts.length > 0 ? "success" : "partial",
      metadata: {
        stepTypes: (raw.steps ?? []).flatMap((value) => {
          const step = stepSchema.safeParse(value);
          return step.success ? [step.data.type] : [];
        }),
      },
    });
  }
}
