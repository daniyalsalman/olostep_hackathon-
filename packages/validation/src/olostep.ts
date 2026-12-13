import { z } from "zod";

export const olostepCrawlSchema = z.object({
  startUrl: z.url(),
  maxPages: z.number().int().min(1).max(1000),
  maxDepth: z.number().int().min(1).max(20).optional(),
  includeUrls: z.array(z.string()).max(100).optional(),
  excludeUrls: z.array(z.string()).max(100).optional(),
  webhookUrl: z.url().optional(),
});

export const olostepBatchSchema = z.object({
  items: z
    .array(
      z.object({
        customId: z.string().min(1).max(200),
        url: z.url(),
      }),
    )
    .min(1)
    .max(100),
  webhookUrl: z.url().optional(),
  idempotencyKey: z.uuid().optional(),
});

export const olostepAnswerSchema = z.object({
  task: z.string().trim().min(1).max(10_000),
  jsonFormat: z.union([z.record(z.string(), z.unknown()), z.string().max(10_000)]).optional(),
});

export const olostepMonitorSchema = z.object({
  query: z.string().trim().min(1).max(10_000),
  frequency: z.string().trim().min(1).max(100).optional(),
  webhookUrl: z.url().optional(),
  includeUrls: z.array(z.url()).max(100).optional(),
});
