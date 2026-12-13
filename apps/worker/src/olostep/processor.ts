import {
  loadOlostepJob,
  markJobCompleted,
  markJobFailed,
  markJobRunning,
  setExternalJobId,
  setJobOutput,
  setJobProgress,
  type Database,
} from "@avp/database";
import type { OlostepClient } from "@avp/olostep";
import type { Logger } from "pino";
import { z } from "zod";
import {
  errorInfo,
  PermanentJobError,
  RetryableJobError,
  toQueueError,
} from "../jobs/errors";
import type { JobInput } from "../jobs/queue-worker";

export interface OlostepOperationDeps {
  db: Database;
  olostep: Pick<
    OlostepClient,
    | "startCrawl"
    | "getCrawl"
    | "crawlPages"
    | "startBatch"
    | "getBatch"
    | "batchItems"
    | "answer"
    | "createMonitor"
  >;
  log: Pick<Logger, "info" | "warn" | "error">;
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const olostepCrawlSchema = z.object({
  startUrl: z.url(),
  maxPages: z.number().int().min(1).max(1000),
  maxDepth: z.number().int().min(1).max(20).optional(),
  includeUrls: z.array(z.string()).max(100).optional(),
  excludeUrls: z.array(z.string()).max(100).optional(),
  webhookUrl: z.url().optional(),
});

const olostepBatchSchema = z.object({
  items: z
    .array(z.object({ customId: z.string().min(1).max(200), url: z.url() }))
    .min(1)
    .max(100),
  webhookUrl: z.url().optional(),
  idempotencyKey: z.uuid().optional(),
});

const olostepAnswerSchema = z.object({
  task: z.string().trim().min(1).max(10_000),
  jsonFormat: z.union([z.record(z.string(), z.unknown()), z.string().max(10_000)]).optional(),
});

const olostepMonitorSchema = z.object({
  query: z.string().trim().min(1).max(10_000),
  frequency: z.string().trim().min(1).max(100).optional(),
  webhookUrl: z.url().optional(),
  includeUrls: z.array(z.url()).max(100).optional(),
});

async function pollCrawl(
  olostep: OlostepOperationDeps["olostep"],
  db: Database,
  jobId: string,
  externalJobId: string,
) {
  for (let i = 0; i < 60; i++) {
    const status = await olostep.getCrawl(externalJobId);
    await setJobProgress(db, jobId, 20 + Math.round(((i + 1) / 60) * 70));
    if (status.status !== "completed") {
      await sleep(5_000);
      continue;
    }
    const pages: { url: string; retrieveId: string }[] = [];
    for await (const page of olostep.crawlPages(externalJobId)) {
      pages.push({ url: page.url, retrieveId: page.retrieveId });
      if (pages.length >= 1000) break;
    }
    return { status: status.status, pagesCount: status.pagesCount, pages, usage: status.usage };
  }
  return { status: "running", pagesCount: 0, pages: [] };
}

async function pollBatch(
  olostep: OlostepOperationDeps["olostep"],
  db: Database,
  jobId: string,
  externalJobId: string,
) {
  for (let i = 0; i < 60; i++) {
    const status = await olostep.getBatch(externalJobId);
    await setJobProgress(db, jobId, 20 + Math.round(((i + 1) / 60) * 70));
    if (status.status !== "completed") {
      await sleep(5_000);
      continue;
    }
    const items: { customId: string; url: string; retrieveId: string | null }[] = [];
    for await (const item of olostep.batchItems(externalJobId, "completed")) {
      items.push(item);
      if (items.length >= 1000) break;
    }
    return { status: status.status, total: status.total, completed: status.completed, items };
  }
  return { status: "running", total: 0, completed: 0, items: [] };
}

export async function runOlostepOperation(
  deps: OlostepOperationDeps,
  input: JobInput,
) {
  const { db, olostep, log } = deps;
  const [job] = await loadOlostepJob(db, input.workspaceId, input.jobId);
  if (!job) throw new PermanentJobError("JOB_NOT_FOUND", "Olostep job not found");
  if (job.status === "completed" || job.status === "cancelled") {
    return { skipped: true as const };
  }

  try {
    await markJobRunning(db, input.jobId);

    if (job.jobType === "olostep_crawl") {
      const body = olostepCrawlSchema.parse(job.inputMetadata);
      let externalJobId = job.externalJobId;
      if (!externalJobId) {
        const started = await olostep.startCrawl({
          startUrl: body.startUrl,
          maxPages: body.maxPages,
          maxDepth: body.maxDepth,
          includeUrls: body.includeUrls,
          excludeUrls: body.excludeUrls,
          webhookUrl: body.webhookUrl,
        });
        externalJobId = started.id;
        await setExternalJobId(db, input.jobId, externalJobId, { status: started.status });
      }
      const output = await pollCrawl(olostep, db, input.jobId, externalJobId);
      if (output.status === "running") {
        await setJobOutput(db, input.jobId, output);
        throw new RetryableJobError(
          "OLOSTEP_CRAWL_PENDING",
          "Olostep crawl is still running",
        );
      }
      await markJobCompleted(db, input.jobId, output);
      log.info({ jobId: input.jobId, externalJobId, output }, "Olostep crawl completed");
      return output;
    }

    if (job.jobType === "olostep_batch") {
      const body = olostepBatchSchema.parse(job.inputMetadata);
      let externalJobId = job.externalJobId;
      if (!externalJobId) {
        const started = await olostep.startBatch({
          items: body.items,
          webhookUrl: body.webhookUrl,
          idempotencyKey: body.idempotencyKey,
        });
        externalJobId = started.id;
        await setExternalJobId(db, input.jobId, externalJobId, { status: started.status });
      }
      const output = await pollBatch(olostep, db, input.jobId, externalJobId);
      if (output.status === "running") {
        await setJobOutput(db, input.jobId, output);
        throw new RetryableJobError(
          "OLOSTEP_BATCH_PENDING",
          "Olostep batch is still running",
        );
      }
      await markJobCompleted(db, input.jobId, output);
      log.info({ jobId: input.jobId, externalJobId, output }, "Olostep batch completed");
      return output;
    }

    if (job.jobType === "olostep_answer") {
      const body = olostepAnswerSchema.parse(job.inputMetadata);
      const result = await olostep.answer({
        task: body.task,
        jsonFormat: body.jsonFormat,
      });
      const output = {
        externalJobId: result.id,
        content: result.content,
        sources: result.sources,
        usage: result.usage,
      };
      await markJobCompleted(db, input.jobId, output);
      log.info({ jobId: input.jobId, answerId: result.id }, "Olostep answer completed");
      return output;
    }

    if (job.jobType === "olostep_monitor") {
      const body = olostepMonitorSchema.parse(job.inputMetadata);
      const result = await olostep.createMonitor({
        query: body.query,
        frequency: body.frequency,
        webhookUrl: body.webhookUrl,
        includeUrls: body.includeUrls,
      });
      await setExternalJobId(db, input.jobId, result.id, { status: result.status });
      await markJobCompleted(db, input.jobId, { status: result.status });
      log.info({ jobId: input.jobId, monitorId: result.id }, "Olostep monitor created");
      return { status: result.status };
    }

    throw new PermanentJobError("UNKNOWN_OLOSTEP_JOB", `Unknown job type: ${job.jobType}`);
  } catch (err) {
    const info = errorInfo(err);
    const final = !info.retryable || input.attempt >= input.maxAttempts;
    await markJobFailed(db, input.jobId, info, final);
    log.error({ jobId: input.jobId, err: info, final }, "Olostep job failed");
    throw toQueueError(err, info);
  }
}
