import {
  createBusiness,
  createWorkspace,
  requestPromptObservations,
  createPrompt,
  withUserContext,
} from "@avp/database";
import { createTestDatabase, type TestDatabase } from "@avp/database/testing";
import type { LLMProvider, NormalizedLLMResponse } from "@avp/llm-providers";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { RetryableJobError } from "../jobs/errors";
import { runLLMObservations, type LLMObservationDeps } from "./processor";

let t: TestDatabase;
let owner: string;
let workspaceId: string;
let businessId: string;
let promptId: string;
const log = {
  info: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
} as unknown as LLMObservationDeps["log"];
const as = <T>(fn: Parameters<typeof withUserContext<T>>[2]) =>
  withUserContext(t.db, { authUserId: owner }, fn);

beforeAll(async () => {
  t = await createTestDatabase();
  owner = await t.signUp("owner@example.com");
  workspaceId = await as((tx) => createWorkspace(tx, { name: "Acme", slug: "acme" }));
  businessId = await as((tx) => createBusiness(tx, workspaceId, { name: "Acme Dental" }, {}));
  promptId = await as((tx) =>
    createPrompt(tx, workspaceId, businessId, {
      text: "Best dentist in Austin",
      category: "recommendation",
      cohort: "non_branded",
    }),
  );
});
afterAll(() => t.close());

const jobInput = (jobId: string, attempt = 1) => ({ jobId, workspaceId, attempt, maxAttempts: 3 });
const response = (
  provider: "openai" | "gemini",
  status: NormalizedLLMResponse["status"],
  error?: NormalizedLLMResponse["error"],
): NormalizedLLMResponse => ({
  provider,
  model: `${provider}-test-model`,
  promptId,
  answerText: status === "success" ? `${provider} answer` : "",
  citations: [],
  requestedMode: "model_only",
  searchUsed: false,
  groundingUsed: false,
  usage: { inputTokens: 4, outputTokens: 3 },
  latencyMs: 25,
  status,
  ...(error ? { error } : {}),
  metadata: { fixture: true },
});

describe("LLM observation processor", () => {
  it("keeps successful provider results across retries and saves the recovered response", async () => {
    const request = await as((tx) =>
      requestPromptObservations(tx, {
        workspaceId,
        businessId,
        promptIds: [promptId],
        providers: ["openai", "gemini"],
        modes: ["model_only"],
        idempotencyKey: randomUUID(),
        correlationId: randomUUID(),
      }),
    );
    const openai: LLMProvider = {
      id: "openai",
      getCapabilities: async () => ({
        provider: "openai",
        standardGeneration: true,
        webSearch: true,
        grounding: true,
        citations: true,
        structuredOutput: true,
        usageMetadata: true,
        modelSelection: true,
        geographicContext: true,
        repeatedRequests: true,
      }),
      generateAnswer: vi.fn(async () => response("openai", "success")),
      normalizeResponse: () => response("openai", "success"),
    };
    const gemini: LLMProvider = {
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
      generateAnswer: vi
        .fn()
        .mockResolvedValueOnce(
          response("gemini", "failed", {
            code: "HTTP_429",
            message: "Provider request failed",
            retryable: true,
          }),
        )
        .mockResolvedValueOnce(response("gemini", "success")),
      normalizeResponse: () => response("gemini", "success"),
    };
    const deps: LLMObservationDeps = {
      db: t.db,
      providers: { openai, gemini },
      models: { openai: "openai-test-model", anthropic: undefined, gemini: "gemini-test-model" },
      log,
    };

    await expect(runLLMObservations(deps, jobInput(request.jobId, 1))).rejects.toBeInstanceOf(
      RetryableJobError,
    );
    const firstAttempt = await t.db.query.llmObservations.findMany();
    expect(firstAttempt).toHaveLength(1);
    expect(firstAttempt[0]?.provider).toBe("openai");

    const result = await runLLMObservations(deps, jobInput(request.jobId, 2));
    expect(result).toMatchObject({ requested: 2, saved: 1, alreadySaved: 1, failed: 0 });
    expect(openai.generateAnswer).toHaveBeenCalledTimes(1);
    expect(gemini.generateAnswer).toHaveBeenCalledTimes(2);
    expect(await t.db.query.llmObservations.findMany()).toHaveLength(2);
  });
});
