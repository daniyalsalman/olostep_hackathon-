/**
 * Domain vocabulary shared by the web app, worker and packages.
 * Definitions follow docs/MEASUREMENT_METHODOLOGY.md; change them only together with that document.
 */

/** Workspace-scoped roles. Platform administration is deliberately NOT a workspace role. */
export const WORKSPACE_ROLES = ["owner", "admin", "analyst", "viewer"] as const;
export type WorkspaceRole = (typeof WORKSPACE_ROLES)[number];

/** Every observation records which research mode produced it; modes are never merged. */
export const TESTING_MODES = ["model_only", "web_grounded"] as const;
export type TestingMode = (typeof TESTING_MODES)[number];

export const LLM_PROVIDERS = ["openai", "anthropic", "gemini", "perplexity"] as const;
export type LlmProvider = (typeof LLM_PROVIDERS)[number];

/** Providers with direct adapters shipped by the current implementation. */
export const SUPPORTED_LLM_PROVIDERS = ["openai", "anthropic", "gemini"] as const;
export type SupportedLlmProvider = (typeof SUPPORTED_LLM_PROVIDERS)[number];

/** Primary, mutually exclusive recommendation states for one entity in one response. */
export const RECOMMENDATION_STATUSES = [
  "recommended",
  "shortlisted",
  "neutral_mention",
  "negative_mention",
  "ambiguous",
  "not_mentioned",
] as const;
export type RecommendationStatus = (typeof RECOMMENDATION_STATUSES)[number];

/** Sentiment is stored separately from recommendation status. */
export const SENTIMENTS = ["positive", "neutral", "negative", "mixed", "unknown"] as const;
export type Sentiment = (typeof SENTIMENTS)[number];

export const PROMPT_CATEGORIES = [
  "discovery",
  "recommendation",
  "comparison",
  "pricing",
  "location_discovery",
  "problem_solving",
  "brand_research",
  "alternatives",
  "product_discovery",
  "service_discovery",
  "reputation_trust",
  "informational",
] as const;
export type PromptCategory = (typeof PROMPT_CATEGORIES)[number];

/** Branded and non-branded prompts form separate cohorts and are never silently combined. */
export const PROMPT_COHORTS = ["branded", "non_branded"] as const;
export type PromptCohort = (typeof PROMPT_COHORTS)[number];

/** Lifecycle for evidence-backed strategist recommendations. */
export const STRATEGIST_STATUSES = [
  "suggested",
  "approved",
  "in_progress",
  "completed",
  "dismissed",
] as const;
export type StrategistStatus = (typeof STRATEGIST_STATUSES)[number];

export const STRATEGIST_CATEGORIES = [
  "content",
  "citations",
  "entity_consistency",
  "reputation",
  "technical",
  "competitive_gap",
] as const;
export type StrategistCategory = (typeof STRATEGIST_CATEGORIES)[number];

export const STRATEGIST_PRIORITIES = ["low", "medium", "high", "critical"] as const;
export type StrategistPriority = (typeof STRATEGIST_PRIORITIES)[number];

export const STRATEGIST_EFFORTS = ["low", "medium", "high"] as const;
export type StrategistEffort = (typeof STRATEGIST_EFFORTS)[number];

/** Persistent job states (PostgreSQL is the audit record; BullMQ only executes). */
export const JOB_STATUSES = [
  "queued",
  "delayed",
  "running",
  "completed",
  "failed",
  "cancelled",
  "awaiting_dependencies",
] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];

/** Role hierarchy. Mirrored by `app.role_rank()` in the database (verified by a database test). */
export const ROLE_RANK: Record<WorkspaceRole, number> = {
  owner: 4,
  admin: 3,
  analyst: 2,
  viewer: 1,
};

/** Module 10 entity match levels, strongest first. Only exact/verified/strong count as mentions. */
export const ENTITY_MATCH_LEVELS = [
  "exact",
  "verified_alias",
  "strong_contextual",
  "weak_contextual",
  "ambiguous",
  "not_matched",
] as const;
export type EntityMatchLevel = (typeof ENTITY_MATCH_LEVELS)[number];

/** Module 12: how a cited source relates to the target business. */
export const CITATION_SOURCE_TYPES = ["business", "competitor", "third_party"] as const;
export type CitationSourceType = (typeof CITATION_SOURCE_TYPES)[number];
