import { z } from "zod";
import {
  generateAnswerInputSchema,
  normalizedLLMResponseSchema,
  ProviderRequestError,
  type GenerateAnswerInput,
  type LLMProvider,
  type NormalizedLLMResponse,
  type ProviderCapabilities,
  type ProviderId,
} from "./contracts";
import { classifyProviderError, failureResponse, uniqueCitations } from "./utils";

export const OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1";

/** Default OpenRouter model per measured vendor; overridable from worker configuration. */
export const OPENROUTER_DEFAULT_MODELS: Record<ProviderId, string> = {
  openai: "openai/gpt-4o-mini",
  anthropic: "anthropic/claude-haiku-4.5",
  gemini: "google/gemini-3.5-flash-lite",
};

const responseSchema = z.looseObject({
  id: z.string().optional(),
  model: z.string().optional(),
  choices: z
    .array(
      z.looseObject({
        finish_reason: z.string().nullish(),
        message: z.looseObject({
          content: z.string().nullish(),
          annotations: z
            .array(
              z.looseObject({
                type: z.string(),
                url_citation: z
                  .looseObject({
                    url: z.string(),
                    title: z.string().nullish(),
                    content: z.string().nullish(),
                    start_index: z.number().int().nullish(),
                    end_index: z.number().int().nullish(),
                  })
                  .optional(),
              }),
            )
            .nullish(),
        }),
      }),
    )
    .min(1),
  usage: z
    .looseObject({
      prompt_tokens: z.number().int().optional(),
      completion_tokens: z.number().int().optional(),
      cost: z.number().optional(),
    })
    .nullish(),
});

/**
 * Measures a vendor's model through OpenRouter's OpenAI-compatible Chat Completions API.
 * The observation keeps the vendor as `provider` (e.g. "anthropic") and records the route in
 * metadata, so OpenRouter-routed results are never mistaken for direct API results.
 * `web_grounded` uses OpenRouter's web plugin; citations come from `url_citation` annotations.
 */
export class OpenRouterProvider implements LLMProvider {
  constructor(
    readonly id: ProviderId,
    private readonly apiKey: string,
    private readonly defaultModel: string = OPENROUTER_DEFAULT_MODELS[id],
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  async getCapabilities(): Promise<ProviderCapabilities> {
    return {
      provider: this.id,
      standardGeneration: true,
      webSearch: true,
      grounding: false,
      citations: true,
      structuredOutput: false,
      usageMetadata: true,
      modelSelection: true,
      geographicContext: true,
      repeatedRequests: true,
    };
  }

  async generateAnswer(input: GenerateAnswerInput): Promise<NormalizedLLMResponse> {
    const parsed = generateAnswerInputSchema.parse(input);
    const model = parsed.model ?? this.defaultModel;
    const started = Date.now();
    const geo = parsed.geographicContext;
    const location = [geo?.city, geo?.country].filter(Boolean).join(", ");
    const messages = [
      ...(location
        ? [{ role: "system", content: `The user's approximate location is ${location}.` }]
        : []),
      { role: "user", content: parsed.promptText },
    ];
    try {
      const res = await this.fetchImpl(`${OPENROUTER_BASE_URL}/chat/completions`, {
        method: "POST",
        headers: {
          authorization: `Bearer ${this.apiKey}`,
          "content-type": "application/json",
          "x-title": "AI Visibility Platform",
        },
        body: JSON.stringify({
          model,
          messages,
          ...(parsed.mode === "web_grounded" ? { plugins: [{ id: "web", max_results: 5 }] } : {}),
          usage: { include: true },
        }),
        signal: AbortSignal.timeout(parsed.timeoutMs),
      });
      if (!res.ok) {
        const status = res.status;
        throw new ProviderRequestError(
          status === 401 || status === 403
            ? "Provider authentication failed"
            : status === 402
              ? "OpenRouter credits exhausted"
              : "Provider request failed",
          `OPENROUTER_HTTP_${status}`,
          status === 408 || status === 429 || status >= 500,
        );
      }
      return this.normalizeResponse(await res.json(), { ...parsed, model }, Date.now() - started);
    } catch (error) {
      const timedOut = error instanceof Error && error.name === "TimeoutError";
      return failureResponse(
        this.id,
        parsed.promptId,
        parsed.mode,
        timedOut
          ? { code: "TIMEOUT", message: "Provider request timed out", retryable: true }
          : classifyProviderError(error),
        model,
        Date.now() - started,
      );
    }
  }

  normalizeResponse(
    response: unknown,
    input: GenerateAnswerInput,
    latencyMs = 0,
  ): NormalizedLLMResponse {
    const r = responseSchema.parse(response);
    const choice = r.choices[0]!;
    const citations = uniqueCitations(
      (choice.message.annotations ?? []).flatMap((a) => {
        const c = a.type === "url_citation" ? a.url_citation : undefined;
        if (!c || !URL.canParse(c.url)) return [];
        return [
          {
            url: c.url,
            ...(c.title ? { title: c.title.slice(0, 500) } : {}),
            ...(c.content ? { snippet: c.content.slice(0, 4_000) } : {}),
            ...(typeof c.start_index === "number" && c.start_index >= 0
              ? { startIndex: c.start_index }
              : {}),
            ...(typeof c.end_index === "number" && c.end_index >= 0
              ? { endIndex: c.end_index }
              : {}),
          },
        ];
      }),
    );
    const answerText = choice.message.content ?? "";
    const grounded = input.mode === "web_grounded";
    return normalizedLLMResponseSchema.parse({
      provider: this.id,
      model: r.model ?? input.model ?? this.defaultModel,
      ...(r.id ? { responseId: r.id } : {}),
      promptId: input.promptId,
      answerText,
      citations,
      requestedMode: input.mode,
      searchUsed: grounded,
      groundingUsed: false,
      usage: {
        ...(r.usage?.prompt_tokens !== undefined ? { inputTokens: r.usage.prompt_tokens } : {}),
        ...(r.usage?.completion_tokens !== undefined
          ? { outputTokens: r.usage.completion_tokens }
          : {}),
        ...(r.usage?.cost !== undefined ? { estimatedCost: r.usage.cost } : {}),
      },
      latencyMs,
      status: answerText ? (choice.finish_reason === "length" ? "partial" : "success") : "failed",
      ...(answerText
        ? {}
        : {
            error: {
              code: "EMPTY_ANSWER",
              message: "Provider returned no answer text",
              retryable: true,
            },
          }),
      metadata: {
        route: "openrouter",
        finishReason: choice.finish_reason ?? null,
        webPlugin: grounded,
      },
    });
  }
}
