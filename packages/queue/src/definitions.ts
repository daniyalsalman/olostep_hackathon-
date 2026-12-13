import type { DefaultJobOptions } from "bullmq";

/** One queue per workload type (spec Part 9.1). Names are a public contract between web and worker. */
export const QUEUE_NAMES = [
  "business-research",
  "external-research",
  "olostep-operations",
  "prompt-intelligence",
  "llm-monitoring",
  "monitoring-runs",
  "response-processing",
  "analytics",
  "agent-analysis",
  "reporting",
  "notifications",
] as const;
export type QueueName = (typeof QUEUE_NAMES)[number];

/**
 * Default retry policy: exponential backoff, bounded attempts, and retained failures so exhausted
 * jobs stay inspectable (our dead-letter equivalent; PostgreSQL `jobs` remains the audit record).
 */
export const DEFAULT_JOB_OPTIONS: DefaultJobOptions = {
  attempts: 5,
  backoff: { type: "exponential", delay: 2_000 },
  removeOnComplete: { age: 24 * 60 * 60, count: 1_000 },
  removeOnFail: { age: 14 * 24 * 60 * 60 },
};

/** Per-queue worker concurrency defaults; overridable from worker configuration. */
export const DEFAULT_CONCURRENCY: Record<QueueName, number> = {
  "business-research": 4,
  "external-research": 4,
  "olostep-operations": 2,
  "prompt-intelligence": 2,
  "llm-monitoring": 8,
  "monitoring-runs": 4,
  "response-processing": 8,
  analytics: 2,
  "agent-analysis": 1,
  reporting: 2,
  notifications: 4,
};
