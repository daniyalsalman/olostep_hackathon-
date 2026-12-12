import "server-only";
import { createEnqueue, createRedisConnection, type Enqueue } from "@avp/queue";
import { serverEnv } from "./env";

const globalForQueue = globalThis as unknown as { avpEnqueue?: Enqueue | null };

/** Queue producer, or null when Redis is not configured (background features are unavailable). */
export function getEnqueue(): Enqueue | null {
  if (globalForQueue.avpEnqueue === undefined) {
    const url = serverEnv().REDIS_URL;
    globalForQueue.avpEnqueue = url
      ? createEnqueue(createRedisConnection(url, { maxRetriesPerRequest: 1 }))
      : null;
  }
  return globalForQueue.avpEnqueue;
}
