import { Queue } from "bullmq";
import type { Redis } from "ioredis";
import { DEFAULT_JOB_OPTIONS, type QueueName } from "./definitions";
import { baseJobPayloadSchema, validatePayload, type BaseJobPayload } from "./payloads";

export type Enqueue = (queue: QueueName, payload: BaseJobPayload) => Promise<void>;

/**
 * Producer for request handlers. The BullMQ jobId is the `jobs` row id, so enqueueing the same row
 * twice is a no-op: callers can safely re-enqueue an in-flight job after a transient failure.
 */
export function createEnqueue(connection: Redis): Enqueue {
  const queues = new Map<QueueName, Queue>();
  return async (name, payload) => {
    const data = validatePayload(baseJobPayloadSchema, payload);
    let queue = queues.get(name);
    if (!queue) {
      queue = new Queue(name, { connection, defaultJobOptions: DEFAULT_JOB_OPTIONS });
      queues.set(name, queue);
    }
    await queue.add(name, data, { jobId: data.jobId });
  };
}
