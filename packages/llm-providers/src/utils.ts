import {
  ProviderRequestError,
  type NormalizedLLMResponse,
  type ProviderError,
  type ProviderId,
} from "./contracts";

export function classifyProviderError(error: unknown): ProviderError {
  if (error instanceof ProviderRequestError)
    return { code: error.code, message: error.message, retryable: error.retryable };
  if (error instanceof Error) {
    const status = "status" in error && typeof error.status === "number" ? error.status : undefined;
    const code = "code" in error && typeof error.code === "string" ? error.code : undefined;
    return {
      code: code ?? (status ? `HTTP_${status}` : "PROVIDER_ERROR"),
      message:
        status === 401 || status === 403
          ? "Provider authentication failed"
          : "Provider request failed",
      retryable: status === 408 || status === 409 || status === 429 || (status ?? 0) >= 500,
    };
  }
  return { code: "PROVIDER_ERROR", message: "Provider request failed", retryable: false };
}

export function failureResponse(
  provider: ProviderId,
  promptId: string,
  mode: "model_only" | "web_grounded",
  error: ProviderError,
  model = "unknown",
  latencyMs = 0,
): NormalizedLLMResponse {
  return {
    provider,
    model,
    promptId,
    answerText: "",
    citations: [],
    requestedMode: mode,
    searchUsed: false,
    groundingUsed: false,
    usage: {},
    latencyMs,
    status: "failed" as const,
    error,
    metadata: {},
  };
}

export function uniqueCitations<T extends { url: string }>(citations: T[]): T[] {
  const seen = new Set<string>();
  return citations.filter((citation) => {
    if (seen.has(citation.url)) return false;
    seen.add(citation.url);
    return true;
  });
}
