import type { Database } from "@avp/database";
import type { LLMProvider } from "@avp/llm-providers";
import type { SupportedLlmProvider } from "@avp/shared";
import type { ConnectionOptions } from "bullmq";
import type { Logger } from "pino";
import { startQueueWorker } from "../jobs/queue-worker";
import { runMonitoringRun } from "./processor";

export function startMonitoringRunWorker(opts: {
  connection: ConnectionOptions;
  db: Database;
  providers: Partial<Record<SupportedLlmProvider, LLMProvider>>;
  models: Record<SupportedLlmProvider, string | undefined>;
  log: Logger;
}) {
  return startQueueWorker({
    queue: "monitoring-runs",
    connection: opts.connection,
    log: opts.log,
    // A run makes many sequential provider calls; keep the lock long enough.
    lockDuration: 300_000,
    process: (input, log) =>
      runMonitoringRun({ db: opts.db, providers: opts.providers, models: opts.models, log }, input),
  });
}
