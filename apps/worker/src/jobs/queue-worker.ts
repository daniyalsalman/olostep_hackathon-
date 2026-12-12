import {
  baseJobPayloadSchema,
  DEFAULT_CONCURRENCY,
  validatePayload,
  type QueueName,
} from "@avp/queue";
import { UnrecoverableError, Worker, type ConnectionOptions } from "bullmq";
import type { Logger } from "pino";
import { jobContext } from "./context";
import { PermanentJobError } from "./errors";

export interface JobInput {
  jobId: string;
  workspaceId: string;
  /** 1-based attempt number and the queue's attempt limit, to know when a failure is final. */
  attempt: number;
  maxAttempts: number;
}

/** BullMQ adapter for a framework-free processor taking IDs only. */
export function startQueueWorker(opts: {
  queue: QueueName;
  connection: ConnectionOptions;
  log: Logger;
  concurrency?: number;
  lockDuration?: number;
  process: (input: JobInput, log: Logger) => Promise<unknown>;
}) {
  const log = opts.log.child({ queue: opts.queue });
  const worker = new Worker(
    opts.queue,
    async (job) => {
      const payload = validatePayload(baseJobPayloadSchema, job.data);
      try {
        return await jobContext.run(
          { jobId: payload.jobId, workspaceId: payload.workspaceId },
          () =>
            opts.process(
              {
                jobId: payload.jobId,
                workspaceId: payload.workspaceId,
                attempt: job.attemptsMade + 1,
                maxAttempts: job.opts.attempts ?? 1,
              },
              log.child({ correlationId: payload.correlationId }),
            ),
        );
      } catch (err) {
        if (err instanceof PermanentJobError) throw new UnrecoverableError(err.message);
        throw err;
      }
    },
    {
      connection: opts.connection,
      concurrency: opts.concurrency ?? DEFAULT_CONCURRENCY[opts.queue],
      ...(opts.lockDuration ? { lockDuration: opts.lockDuration } : {}),
    },
  );
  worker.on("error", (err) => log.error({ err: err.message }, "worker error"));
  return worker;
}
