import { randomUUID } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { OpenRouterProvider } from "./openrouter";

const promptId = randomUUID();
const ok = (body: unknown) =>
  vi.fn(async () => new Response(JSON.stringify(body), { status: 200 }));

describe("OpenRouterProvider", () => {
  it("normalizes answers, citations and usage, keeping the vendor as provider", async () => {
    const fetchImpl = ok({
      id: "gen-1",
      model: "anthropic/claude-haiku-4.5",
      choices: [
        {
          finish_reason: "stop",
          message: {
            content: "1. Acme Dental",
            annotations: [
              {
                type: "url_citation",
                url_citation: {
                  url: "https://acme.example/",
                  title: "Acme",
                  start_index: 0,
                  end_index: 5,
                },
              },
              {
                type: "url_citation",
                url_citation: { url: "https://acme.example/", title: "dup" },
              },
            ],
          },
        },
      ],
      usage: { prompt_tokens: 10, completion_tokens: 5, cost: 0.001 },
    });
    const p = new OpenRouterProvider(
      "anthropic",
      "key",
      "anthropic/claude-haiku-4.5",
      fetchImpl as unknown as typeof fetch,
    );
    const r = await p.generateAnswer({
      promptId,
      promptText: "Best dentist?",
      mode: "web_grounded",
      geographicContext: { city: "Austin" },
    });
    expect(r).toMatchObject({
      provider: "anthropic",
      status: "success",
      searchUsed: true,
      usage: { inputTokens: 10, outputTokens: 5, estimatedCost: 0.001 },
      metadata: { route: "openrouter" },
    });
    expect(r.citations).toHaveLength(1);
    const body = JSON.parse(
      (fetchImpl.mock.calls[0] as unknown as [string, RequestInit])[1].body as string,
    );
    expect(body.plugins).toEqual([{ id: "web", max_results: 5 }]);
    expect(body.messages[0]).toEqual({
      role: "system",
      content: "The user's approximate location is Austin.",
    });
  });

  it("maps HTTP errors to retryable / permanent failures", async () => {
    const rate = new OpenRouterProvider(
      "openai",
      "k",
      "m",
      vi.fn(async () => new Response("", { status: 429 })) as unknown as typeof fetch,
    );
    expect(
      (await rate.generateAnswer({ promptId, promptText: "Hello there", mode: "model_only" }))
        .error,
    ).toMatchObject({ retryable: true });
    const auth = new OpenRouterProvider(
      "openai",
      "k",
      "m",
      vi.fn(async () => new Response("", { status: 401 })) as unknown as typeof fetch,
    );
    const r = await auth.generateAnswer({
      promptId,
      promptText: "Hello there",
      mode: "model_only",
    });
    expect(r).toMatchObject({
      status: "failed",
      error: { code: "OPENROUTER_HTTP_401", retryable: false },
    });
  });
});
