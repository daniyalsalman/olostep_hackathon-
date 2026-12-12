import OpenAI from "openai";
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
  id: z.string(),
  model: z.string(),
  output: z.array(z.unknown()),
  usage: z
    .object({
      input_tokens: z.number().int().nonnegative(),
      output_tokens: z.number().int().nonnegative(),
    })
    .nullable()
    .optional(),
});
const outputMessageSchema = z.object({
  type: z.string(),
  content: z.array(z.unknown()).optional(),
});
const contentSchema = z.object({
  type: z.string(),
  text: z.string().optional(),
  annotations: z.array(z.unknown()).optional(),
});
const citationSchema = z.object({
  type: z.literal("url_citation"),
  url: z.url(),
  title: z.string().optional(),
  start_index: z.number().int().nonnegative().optional(),
  end_index: z.number().int().nonnegative().optional(),
});

export class OpenAIProvider implements LLMProvider {
  readonly id = "openai" as const;
  private readonly client: OpenAI;

  constructor(
    apiKey: string,
    private readonly defaultModel: string,
    timeoutMs = 45_000,
  ) {
    this.client = new OpenAI({ apiKey, timeout: timeoutMs, maxRetries: 0 });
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
      geographicContext: true,
      repeatedRequests: true,
    };
  }

  async generateAnswer(input: GenerateAnswerInput): Promise<NormalizedLLMResponse> {
    const parsed = generateAnswerInputSchema.parse(input);
    const started = Date.now();
    try {
      const response = await this.client.responses.create(
        {
          model: parsed.model ?? this.defaultModel,
          input: parsed.promptText,
          ...(parsed.mode === "web_grounded"
            ? {
                tools: [
                  {
                    type: "web_search" as const,
                    ...(parsed.geographicContext &&
                    (parsed.geographicContext.city || parsed.geographicContext.country)
                      ? {
                          user_location: {
                            type: "approximate" as const,
                            ...parsed.geographicContext,
                          },
                        }
                      : {}),
                  },
                ],
              }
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
    const answerParts: string[] = [];
    const citations: Array<{
      url: string;
      title?: string;
      startIndex?: number;
      endIndex?: number;
    }> = [];
    let searchUsed = false;
    for (const output of raw.output) {
      const item = outputMessageSchema.safeParse(output);
      if (!item.success) continue;
      if (item.data.type === "web_search_call") searchUsed = true;
      if (item.data.type !== "message") continue;
      for (const block of item.data.content ?? []) {
        const content = contentSchema.safeParse(block);
        if (!content.success) continue;
        if (content.data.type === "output_text" && content.data.text)
          answerParts.push(content.data.text);
        for (const annotation of content.data.annotations ?? []) {
          const citation = citationSchema.safeParse(annotation);
          if (citation.success) {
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
    }
    return normalizedLLMResponseSchema.parse({
      provider: this.id,
      model: raw.model,
      responseId: raw.id,
      promptId: input.promptId,
      answerText: answerParts.join("\n"),
      citations: uniqueCitations(citations),
      requestedMode: input.mode,
      searchUsed,
      groundingUsed: searchUsed,
      usage: raw.usage
        ? { inputTokens: raw.usage.input_tokens, outputTokens: raw.usage.output_tokens }
        : {},
      latencyMs,
      status: answerParts.length > 0 ? "success" : "partial",
      metadata: {
        outputTypes: raw.output.flatMap((item) => {
          const parsed = outputMessageSchema.safeParse(item);
          return parsed.success ? [parsed.data.type] : [];
        }),
      },
    });
  }
}
