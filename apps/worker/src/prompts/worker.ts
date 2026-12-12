import type { Database } from "@avp/database";
import type { ConnectionOptions } from "bullmq";
import type { Logger } from "pino";
import { startQueueWorker } from "../jobs/queue-worker";
import { runPromptGeneration } from "./processor";
import type { LLMProvider } from "@avp/llm-providers";

export function startPromptGenerationWorker(opts: {
  connection: ConnectionOptions;
  db: Database;
  log: Logger;
  llmProvider?: LLMProvider;
}) {
  return startQueueWorker({
    queue: "prompt-intelligence",
    connection: opts.connection,
    log: opts.log,
    process: (input, log) =>
      runPromptGeneration({ db: opts.db, log, llmProvider: opts.llmProvider }, input),
  });
}
