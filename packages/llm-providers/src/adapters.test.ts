import { describe, expect, it } from "vitest";
import { AnthropicProvider } from "./anthropic";
import { GeminiProvider } from "./gemini";
import { OpenAIProvider } from "./openai";
import { generateAnswerInputSchema, normalizedLLMResponseSchema } from "./contracts";

const promptId = "00000000-0000-4000-8000-000000000001";
const input = {
  promptId,
  promptText: "Which clinic should I choose?",
  mode: "web_grounded" as const,
};

describe("provider contracts and normalization", () => {
  it("validates requests at the provider boundary", () => {
    expect(generateAnswerInputSchema.parse(input).promptId).toBe(promptId);
    expect(() => generateAnswerInputSchema.parse({ ...input, promptId: "bad" })).toThrow();
  });

  it("normalizes OpenAI Responses text, citations, usage and search metadata", async () => {
    const provider = new OpenAIProvider("test-key", "test-model");
    const response = provider.normalizeResponse(
      {
        id: "resp_123",
        model: "gpt-test",
        output: [
          { type: "web_search_call", id: "search_123" },
          {
            type: "message",
            content: [
              {
                type: "output_text",
                text: "Choose Example Clinic.",
                annotations: [
                  {
                    type: "url_citation",
                    url: "https://example.com/clinic",
                    title: "Clinic",
                    start_index: 0,
                    end_index: 21,
                  },
                ],
              },
            ],
          },
        ],
        usage: { input_tokens: 12, output_tokens: 8 },
      },
      input,
      120,
    );
    expect(response.answerText).toBe("Choose Example Clinic.");
    expect(response.searchUsed).toBe(true);
    expect(response.citations[0]?.url).toBe("https://example.com/clinic");
    expect(response.usage).toEqual({ inputTokens: 12, outputTokens: 8 });
    expect(normalizedLLMResponseSchema.parse(response)).toEqual(response);
  });

  it("normalizes Anthropic Messages citations and server tool usage", async () => {
    const provider = new AnthropicProvider("test-key", "test-model");
    const response = provider.normalizeResponse(
      {
        id: "msg_123",
        model: "claude-test",
        stop_reason: "end_turn",
        content: [
          {
            type: "server_tool_use",
            name: "web_search",
            id: "srv_123",
            input: { query: "clinic" },
          },
          {
            type: "text",
            text: "Example Clinic is an option.",
            citations: [
              {
                type: "web_search_result_location",
                url: "https://example.com",
                title: "Example",
                cited_text: "Clinic listing",
              },
            ],
          },
        ],
        usage: { input_tokens: 20, output_tokens: 9 },
      },
      input,
      250,
    );
    expect(response.answerText).toBe("Example Clinic is an option.");
    expect(response.searchUsed).toBe(true);
    expect(response.citations[0]?.snippet).toBe("Clinic listing");
    expect(response.metadata).toEqual({ stopReason: "end_turn" });
  });

  it("normalizes Gemini Interactions search steps and URL annotations", async () => {
    const provider = new GeminiProvider("test-key", "test-model");
    const response = provider.normalizeResponse(
      {
        id: "int_123",
        model: "gemini-test",
        output_text: "Example Clinic is an option.",
        steps: [
          { type: "google_search_call", arguments: { queries: ["clinic"] } },
          {
            type: "model_output",
            content: [
              {
                type: "text",
                text: "Example Clinic is an option.",
                annotations: [
                  { type: "url_citation", url: "https://example.com", title: "Example" },
                ],
              },
            ],
          },
        ],
        usage: { input_tokens: 15, output_tokens: 7 },
      },
      input,
      300,
    );
    expect(response.answerText).toBe("Example Clinic is an option.");
    expect(response.groundingUsed).toBe(true);
    expect(response.citations[0]?.title).toBe("Example");
    expect(response.usage.outputTokens).toBe(7);
  });

  it("reports distinct geography support without claiming provider parity", async () => {
    const [openai, anthropic, gemini] = await Promise.all([
      new OpenAIProvider("key", "model").getCapabilities(),
      new AnthropicProvider("key", "model").getCapabilities(),
      new GeminiProvider("key", "model").getCapabilities(),
    ]);
    expect(openai.geographicContext).toBe(true);
    expect(anthropic.geographicContext).toBe(true);
    expect(gemini.geographicContext).toBe(false);
  });
});
