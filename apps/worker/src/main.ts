import { EnvValidationError } from "@avp/config";
import { createLogger } from "@avp/observability";
import { createRedisConnection } from "@avp/queue";
import { loadEnv } from "./bootstrap/env";
import { startHealthServer } from "./health/server";

/**
 * Worker entrypoint. Phase 0 establishes configuration, logging, Redis connectivity, health checks
 * and graceful shutdown. Queue processors are registered here as each phase delivers them.
 */
async function main(): Promise<void> {
  let env;
  try {
    env = loadEnv();
  } catch (err) {
    if (err instanceof EnvValidationError) {
      process.stderr.write(`${err.message}\n`);
      process.exit(1);
    }
    throw err;
  }

  const log = createLogger({ service: "worker", level: env.LOG_LEVEL });
  const redis = createRedisConnection(env.REDIS_URL);
  redis.on("error", (err) => log.error({ err: err.message }, "redis connection error"));

  const health = startHealthServer(env.WORKER_HEALTH_PORT, [
    { name: "redis", check: async () => (await redis.ping()) === "PONG" },
  ]);

  log.info({ port: env.WORKER_HEALTH_PORT, nodeEnv: env.NODE_ENV }, "worker started");

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    log.info({ signal }, "shutting down");
    health.close();
    // quit() waits for Redis to acknowledge; if Redis is unreachable it would wait forever.
    const quitTimeout = new Promise<void>((resolve) => setTimeout(resolve, 3_000).unref());
    await Promise.race([redis.quit().catch(() => undefined), quitTimeout]);
    redis.disconnect();
    log.info("shutdown complete");
    process.exit(0);
  };
  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

main().catch((err: unknown) => {
  process.stderr.write(
    `worker failed to start: ${err instanceof Error ? err.stack : String(err)}\n`,
  );
  process.exit(1);
});
