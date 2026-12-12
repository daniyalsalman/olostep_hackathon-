import { Redis, type RedisOptions } from "ioredis";

/**
 * Redis connection for BullMQ. `maxRetriesPerRequest: null` is required for blocking worker
 * connections; producers in short-lived requests should pass `{ maxRetriesPerRequest: 1 }` to fail fast.
 */
export function createRedisConnection(url: string, overrides: RedisOptions = {}): Redis {
  return new Redis(url, { maxRetriesPerRequest: null, enableReadyCheck: true, ...overrides });
}

export type { Redis };
