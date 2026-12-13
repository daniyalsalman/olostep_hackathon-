import { EnvValidationError } from "@avp/config";
import { createLogger } from "@avp/observability";
import { createDatabase, queryRows } from "@avp/database";
import { createEnqueue, createRedisConnection } from "@avp/queue";
import type { Worker } from "bullmq";
import { sql } from "drizzle-orm";
import { loadEnv } from "./bootstrap/env";
import { startHealthServer } from "./health/server";
import { startCompetitorDiscoveryWorker } from "./competitors/worker";
import { startPromptGenerationWorker } from "./prompts/worker";
import { startBusinessResearchWorker } from "./research/worker";
import {
  OpenAIProvider,
  AnthropicProvider,
  GeminiProvider,
  OPENROUTER_DEFAULT_MODELS,
  OpenRouterProvider,
  type LLMProvider,
} from "@avp/llm-providers";
import type { SupportedLlmProvider } from "@avp/shared";
import { startMonitoringRunWorker } from "./monitoring/worker";
import { startScheduler } from "./monitoring/scheduler";
import { startLLMObservationWorker } from "./observations/worker";
import { startStrategistWorker } from "./strategist/worker";
import { startReportWorker } from "./reports/worker";
import { deliverPendingEmails } from "./alerts/evaluate";
import { createResendSender } from "@avp/notifications";
import { startOlostepOperationWorker } from "./olostep/worker";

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

  const workers: Worker[] = [];

  const models: Record<SupportedLlmProvider, string | undefined> = {
    openai: env.OPENAI_MODEL,
    anthropic: env.ANTHROPIC_MODEL,
    gemini: env.GEMINI_MODEL,
  };
  const llmProviders: Partial<Record<SupportedLlmProvider, LLMProvider>> = {};
  if (env.OPENAI_API_KEY && env.OPENAI_MODEL) {
    llmProviders.openai = new OpenAIProvider(env.OPENAI_API_KEY, env.OPENAI_MODEL);
  } else if (env.OPENAI_API_KEY || env.OPENAI_MODEL) {
    log.warn("OpenAI requires both OPENAI_API_KEY and OPENAI_MODEL; adapter disabled");
  }
  if (env.ANTHROPIC_API_KEY && env.ANTHROPIC_MODEL) {
    llmProviders.anthropic = new AnthropicProvider(env.ANTHROPIC_API_KEY, env.ANTHROPIC_MODEL);
  } else if (env.ANTHROPIC_API_KEY || env.ANTHROPIC_MODEL) {
    log.warn("Anthropic requires both ANTHROPIC_API_KEY and ANTHROPIC_MODEL; adapter disabled");
  }
  if (env.GEMINI_API_KEY && env.GEMINI_MODEL) {
    llmProviders.gemini = new GeminiProvider(env.GEMINI_API_KEY, env.GEMINI_MODEL);
  } else if (env.GEMINI_API_KEY || env.GEMINI_MODEL) {
    log.warn("Gemini requires both GEMINI_API_KEY and GEMINI_MODEL; adapter disabled");
  }
  if (env.OPENROUTER_API_KEY) {
    const routed = {
      openai: env.OPENROUTER_OPENAI_MODEL,
      anthropic: env.OPENROUTER_ANTHROPIC_MODEL,
      gemini: env.OPENROUTER_GEMINI_MODEL,
    } as const;
    for (const id of ["openai", "anthropic", "gemini"] as const) {
      if (llmProviders[id]) continue; // a direct key always wins
      const model = routed[id] ?? OPENROUTER_DEFAULT_MODELS[id];
      llmProviders[id] = new OpenRouterProvider(id, env.OPENROUTER_API_KEY, model);
      models[id] = model;
    }
    log.info("OpenRouter configured for providers without a direct key");
  }
  const promptGenerationProvider = env.PROMPT_GENERATION_PROVIDER
    ? llmProviders[env.PROMPT_GENERATION_PROVIDER]
    : undefined;
  if (env.PROMPT_GENERATION_PROVIDER && promptGenerationProvider) {
    log.info({ provider: env.PROMPT_GENERATION_PROVIDER }, "LLM prompt generation enabled");
  }
  workers.push(
    startPromptGenerationWorker({
      connection: redis,
      db: database.db,
      log,
      llmProvider: promptGenerationProvider,
    }),
  );
  workers.push(
    startLLMObservationWorker({
      connection: redis,
      db: database.db,
      providers: llmProviders,
      models,
      log,
    }),
    startStrategistWorker({ connection: redis, db: database.db, log }),
    startReportWorker({ connection: redis, db: database.db, log }),
  );
  workers.push(
    startMonitoringRunWorker({
      connection: redis,
      db: database.db,
      providers: llmProviders,
      models,
      log,
    }),
  );
  const emailSender =
    env.RESEND_API_KEY && env.EMAIL_FROM
      ? createResendSender({ apiKey: env.RESEND_API_KEY, from: env.EMAIL_FROM })
      : null;
  if (!emailSender) log.warn("RESEND_API_KEY/EMAIL_FROM not set: alert emails are skipped");
  const scheduler = startScheduler({
    db: database.db,
    enqueue: createEnqueue(redis),
    log,
    afterTick: () => deliverPendingEmails(database.db, emailSender, env.APP_URL, log),
  });
  log.info({ enabledProviders: Object.keys(llmProviders) }, "LLM observation processor configured");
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
      startOlostepOperationWorker({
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
    scheduler.close();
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
