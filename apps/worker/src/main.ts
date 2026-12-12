import { EnvValidationError } from "@avp/config";
import { createLogger } from "@avp/observability";
import { createDatabase, queryRows } from "@avp/database";
import { createRedisConnection } from "@avp/queue";
import type { Worker } from "bullmq";
import { sql } from "drizzle-orm";
import { loadEnv } from "./bootstrap/env";
import { startHealthServer } from "./health/server";
import { startCompetitorDiscoveryWorker } from "./competitors/worker";
import { startPromptGenerationWorker } from "./prompts/worker";
import { startBusinessResearchWorker } from "./research/worker";

/**
 * Worker entrypoint: configuration, logging, Redis and database connectivity, health checks, queue
 * processors and graceful shutdown. Processors whose provider key is missing are not started.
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

  const database = createDatabase(env.DATABASE_URL, { max: 10 });

  const health = startHealthServer(env.WORKER_HEALTH_PORT, [
    { name: "redis", check: async () => (await redis.ping()) === "PONG" },
    {
      name: "database",
      check: async () => (await queryRows(database.db, sql`select 1 as ok`)).length === 1,
    },
  ]);

  const workers: Worker[] = [
    startPromptGenerationWorker({ connection: redis, db: database.db, log }),
  ];
  if (env.OLOSTEP_API_KEY) {
    workers.push(
      startBusinessResearchWorker({
        connection: redis,
        db: database.db,
        olostepApiKey: env.OLOSTEP_API_KEY,
        log,
      }),
      startCompetitorDiscoveryWorker({
        connection: redis,
        db: database.db,
        olostepApiKey: env.OLOSTEP_API_KEY,
        log,
      }),
    );
  } else {
    log.warn("OLOSTEP_API_KEY not set: research and competitor discovery processors disabled");
  }

  log.info(
    { port: env.WORKER_HEALTH_PORT, nodeEnv: env.NODE_ENV, processors: workers.map((w) => w.name) },
    "worker started",
  );

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    log.info({ signal }, "shutting down");
    health.close();
    // Let in-flight jobs finish (bounded); unfinished ones are retried after restart.
    const closeTimeout = new Promise<void>((resolve) => setTimeout(resolve, 20_000).unref());
    await Promise.race([Promise.all(workers.map((w) => w.close())), closeTimeout]);
    await database.close().catch(() => undefined);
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
