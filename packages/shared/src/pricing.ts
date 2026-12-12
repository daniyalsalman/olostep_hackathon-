/**
 * Provider pricing configuration (Module 18). Kept apart from business logic: update these values
 * when provider prices change; monitoring and budget code only call the functions below.
 * All figures are ESTIMATES in USD and are labelled as such wherever they are shown.
 */
export const PRICING_VERSION = "pricing-2026-12";

/** USD per 1M tokens, by model id prefix (longest matching prefix wins). */
export const LLM_TOKEN_PRICES: Record<string, { input: number; output: number }> = {
  "gpt-4o-mini": { input: 0.15, output: 0.6 },
  "openai/gpt-4o-mini": { input: 0.15, output: 0.6 },
  "gpt-4.1-mini": { input: 0.4, output: 1.6 },
  "claude-haiku": { input: 1, output: 5 },
  "anthropic/claude-haiku": { input: 1, output: 5 },
  "gemini-": { input: 0.1, output: 0.4 },
  "google/gemini-": { input: 0.1, output: 0.4 },
};
/** Used when a model has no configured price. Deliberately conservative. */
export const DEFAULT_TOKEN_PRICE = { input: 3, output: 15 };

/** Typical tokens per monitoring request, used for preflight estimates. */
export const TYPICAL_REQUEST_TOKENS = { input: 120, output: 700 };
/** Web-grounded requests carry search fees on top of tokens. */
export const WEB_GROUNDED_SURCHARGE_USD = 0.008;

/** USD per Olostep operation when the API does not report a cost. */
export const OLOSTEP_OPERATION_PRICES: Record<string, number> = {
  search: 0.002,
  scrape: 0.001,
  map: 0.002,
  crawl: 0.001,
  answer: 0.005,
  batch: 0.001,
};

function tokenPrice(model: string) {
  const key = Object.keys(LLM_TOKEN_PRICES)
    .filter((k) => model.startsWith(k))
    .sort((a, b) => b.length - a.length)[0];
  return key ? LLM_TOKEN_PRICES[key]! : DEFAULT_TOKEN_PRICE;
}

/** Estimated cost of one LLM request from its token counts. */
export function estimateLlmCost(input: {
  model: string;
  mode: string;
  inputTokens?: number;
  outputTokens?: number;
}) {
  const p = tokenPrice(input.model);
  const tokens =
    ((input.inputTokens ?? TYPICAL_REQUEST_TOKENS.input) * p.input +
      (input.outputTokens ?? TYPICAL_REQUEST_TOKENS.output) * p.output) /
    1_000_000;
  return tokens + (input.mode === "web_grounded" ? WEB_GROUNDED_SURCHARGE_USD : 0);
}

export function estimateOlostepCost(operation: string, quantity = 1) {
  return (OLOSTEP_OPERATION_PRICES[operation] ?? 0.002) * quantity;
}

/** Preflight (Module 18): request volume and estimated cost of one monitoring run. */
export function estimateMonitoringRun(input: {
  prompts: number;
  providers: Array<{ provider: string; model: string }>;
  modes: string[];
  repetitions: number;
}) {
  let cost = 0;
  for (const p of input.providers)
    for (const mode of input.modes) cost += estimateLlmCost({ model: p.model, mode });
  const perPrompt = cost * input.repetitions;
  return {
    requests: input.prompts * input.providers.length * input.modes.length * input.repetitions,
    estimatedCostUsd: Math.round(perPrompt * input.prompts * 10_000) / 10_000,
    pricingVersion: PRICING_VERSION,
  };
}

/** Models assumed for forecasts made outside the worker (which knows the configured models). */
export const FORECAST_MODELS: Record<string, string> = {
  openai: "gpt-4o-mini",
  anthropic: "claude-haiku",
  gemini: "gemini-",
};

/** Expected scheduled runs per month by monitoring frequency. */
export const RUNS_PER_MONTH: Record<string, number> = {
  daily: 30,
  weekly: 4.35,
  monthly: 1,
  manual: 0,
};
