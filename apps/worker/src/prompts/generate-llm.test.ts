import type { PromptGenerationInput } from "@avp/database";
import type { LLMProvider, GenerateAnswerInput, NormalizedLLMResponse } from "@avp/llm-providers";
import { describe, expect, it, vi } from "vitest";
import { PermanentJobError } from "../jobs/errors";
import { generatePromptsWithLLM } from "./generate-llm";

const input: Omit<PromptGenerationInput, "jobId" | "jobStatus" | "workspaceId"> = {
  business: {
    id: "00000000-0000-4000-8000-000000000001",
    name: "Acme Dental",
    industry: "Healthcare",
    category: "Dentist",
    country: "US",
    defaultLanguage: "en",
    serviceAreas: ["Austin"],
    audience: { customerProblems: [] },
    deletedAt: null,
  },
  services: ["Implants"],
  products: [],
  cities: ["Austin"],
  aliases: ["Acme"],
  competitors: ["Smile Clinic"],
};

function providerFor(answerText: string): LLMProvider {
  return {
    id: "gemini",
    getCapabilities: async () => ({
      provider: "gemini",
      standardGeneration: true,
      webSearch: true,
      grounding: true,
      citations: true,
      structuredOutput: true,
      usageMetadata: true,
      modelSelection: true,
      geographicContext: false,
      repeatedRequests: true,
    }),
    generateAnswer: vi.fn(async (request: GenerateAnswerInput): Promise<NormalizedLLMResponse> => ({
      provider: "gemini",
      model: "gemini-test",
      promptId: request.promptId,
      answerText,
      citations: [],
      requestedMode: request.mode,
      searchUsed: false,
      groundingUsed: false,
      usage: {},
      latencyMs: 5,
      status: "success",
      metadata: {},
    })),
    normalizeResponse: () => {
      throw new Error("not used");
    },
  };
}

describe("LLM prompt drafts", () => {
  it("validates, de-duplicates, profile-checks and scores returned prompts", async () => {
    const provider = providerFor(
      JSON.stringify([
        {
          text: "Best implant dentist in Austin",
          category: "recommendation",
          cohort: "non_branded",
          intent: "choose",
          location: "Austin",
          serviceName: "Implants",
        },
        {
          text: "  best implant dentist in austin  ",
          category: "recommendation",
          cohort: "non_branded",
          intent: "choose",
          location: "Austin",
          serviceName: "Implants",
        },
        {
          text: "Who offers braces in Austin?",
          category: "service_discovery",
          cohort: "non_branded",
          intent: "find",
          location: "Austin",
          serviceName: "Braces",
        },
      ]),
    );
    const result = await generatePromptsWithLLM(input, provider);
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      text: "Best implant dentist in Austin",
      priorityFactors: {
        commercialIntent: 1,
        serviceRelevance: 1,
        geographicRelevance: 1,
        discoveryValue: 1,
      },
    });
  });

  it("rejects provider output that is not a validated JSON list", async () => {
    await expect(generatePromptsWithLLM(input, providerFor("not json"))).rejects.toBeInstanceOf(
      PermanentJobError,
    );
  });
});
