import type { Database } from "@avp/database";
import { OlostepClient } from "@avp/olostep";
import { baseJobPayloadSchema, DEFAULT_CONCURRENCY, validatePayload } from "@avp/queue";
import { UnrecoverableError, Worker, type ConnectionOptions } from "bullmq";
import type { Logger } from "pino";
import { PermanentJobError, runBusinessResearch } from "./processor";

/** BullMQ adapter for the framework-free research processor. */
export function startBusinessResearchWorker(opts: {
  connection: ConnectionOptions;
  db: Database;
  olostepApiKey: string;
  log: Logger;
}) {
  const olostep = new OlostepClient({ apiKey: opts.olostepApiKey });
  const log = opts.log.child({ queue: "business-research" });
  const worker = new Worker(
    "business-research",
    async (job) => {
      const payload = validatePayload(baseJobPayloadSchema, job.data);
      try {
        return await runBusinessResearch(
          { db: opts.db, olostep, log },
          {
            jobId: payload.jobId,
            workspaceId: payload.workspaceId,
            attempt: job.attemptsMade + 1,
            maxAttempts: job.opts.attempts ?? 1,
          },
        );
      } catch (err) {
        if (err instanceof PermanentJobError) throw new UnrecoverableError(err.message);
        throw err;
      }
    },
    { connection: opts.connection, concurrency: DEFAULT_CONCURRENCY["business-research"] },
  );
  worker.on("error", (err) => log.error({ err: err.message }, "worker error"));
  return worker;
}
