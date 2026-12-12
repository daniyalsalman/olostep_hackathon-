import Anthropic from "@anthropic-ai/sdk";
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
  content: z.array(z.unknown()),
  usage: z.object({
    input_tokens: z.number().int().nonnegative(),
    output_tokens: z.number().int().nonnegative(),
  }),
  stop_reason: z.string().nullable().optional(),
});
const blockSchema = z.object({
  type: z.string(),
  text: z.string().optional(),
  name: z.string().optional(),
  citations: z.array(z.unknown()).optional(),
});
const citationSchema = z.object({
  type: z.string(),
  url: z.url().optional(),
  title: z.string().optional(),
  cited_text: z.string().optional(),
});

export class AnthropicProvider implements LLMProvider {
  readonly id = "anthropic" as const;
  private readonly client: Anthropic;

  constructor(
    apiKey: string,
    private readonly defaultModel: string,
    timeoutMs = 45_000,
  ) {
    this.client = new Anthropic({ apiKey, timeout: timeoutMs, maxRetries: 0 });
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
      const response = await this.client.messages.create(
        {
          model: parsed.model ?? this.defaultModel,
          max_tokens: 4096,
          messages: [{ role: "user", content: parsed.promptText }],
          ...(parsed.mode === "web_grounded"
            ? {
                tools: [
                  {
                    type: "web_search_20250305" as const,
                    name: "web_search",
                    ...(parsed.geographicContext &&
                    (parsed.geographicContext.city || parsed.geographicContext.country)
                      ? {
                          user_location: {
                            type: "approximate" as const,
                            ...(parsed.geographicContext.city
                              ? { city: parsed.geographicContext.city }
                              : {}),
                            ...(parsed.geographicContext.country
                              ? { country: parsed.geographicContext.country }
                              : {}),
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
    const citations: Array<{ url: string; title?: string; snippet?: string }> = [];
    let searchUsed = false;
    for (const value of raw.content) {
      const block = blockSchema.safeParse(value);
      if (!block.success) continue;
      if (block.data.type === "text" && block.data.text) answerParts.push(block.data.text);
      if (block.data.type === "server_tool_use" && block.data.name === "web_search")
        searchUsed = true;
      for (const valueCitation of block.data.citations ?? []) {
        const citation = citationSchema.safeParse(valueCitation);
        if (citation.success && citation.data.url) {
          citations.push({
            url: citation.data.url,
            ...(citation.data.title ? { title: citation.data.title } : {}),
            ...(citation.data.cited_text ? { snippet: citation.data.cited_text } : {}),
          });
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
      usage: { inputTokens: raw.usage.input_tokens, outputTokens: raw.usage.output_tokens },
      latencyMs,
      status: answerParts.length > 0 ? "success" : "partial",
      metadata: { stopReason: raw.stop_reason ?? null },
    });
  }
}
