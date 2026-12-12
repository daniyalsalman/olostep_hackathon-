import type { Database } from "@avp/database";
import type { LLMProvider } from "@avp/llm-providers";
import type { SupportedLlmProvider } from "@avp/shared";
import type { ConnectionOptions } from "bullmq";
import type { Logger } from "pino";
import { startQueueWorker } from "../jobs/queue-worker";
import { runLLMObservations } from "./processor";

export function startLLMObservationWorker(opts: {
  connection: ConnectionOptions;
  db: Database;
  providers: Partial<Record<SupportedLlmProvider, LLMProvider>>;
  models: Record<SupportedLlmProvider, string | undefined>;
  log: Logger;
}) {
  return startQueueWorker({
    queue: "llm-monitoring",
    connection: opts.connection,
    log: opts.log,
    concurrency: 1,
    lockDuration: 300_000,
    process: (input, log) =>
      runLLMObservations(
        {
          db: opts.db,
          providers: opts.providers,
          models: opts.models,
          log,
        },
        input,
      ),
  });
}
