import { z } from "zod";

/**
 * Response schemas from the documented Olostep API (docs.olostep.com OpenAPI, Dec 2026).
 * Lenient (`looseObject`, optional fields) so additive API changes do not break parsing, while
 * fields we rely on are still type-checked.
 */
const usage = {
  credits_consumed: z.number().nullish(),
  cost_usd: z.number().nullish(),
};

export const scrapeResponseSchema = z.looseObject({
  id: z.string(),
  url_to_scrape: z.string().optional(),
  result: z
    .looseObject({
      html_content: z.string().nullish(),
      markdown_content: z.string().nullish(),
      text_content: z.string().nullish(),
      json_content: z.string().nullish(),
      links_on_page: z.array(z.string()).nullish(),
      page_metadata: z
        .looseObject({ status_code: z.number().nullish(), title: z.string().nullish() })
        .nullish(),
    })
    .nullish(),
  ...usage,
});

export const mapResponseSchema = z.looseObject({
  id: z.string(),
  urls: z.array(z.string()).default([]),
  urls_count: z.number().nullish(),
  cursor: z.string().nullish(),
  ...usage,
});

const jobStatus = z.string(); // "in_progress" | "completed" | "failed" (documented), open for additions

export const crawlSchema = z.looseObject({
  id: z.string(),
  status: jobStatus,
  start_url: z.string().optional(),
  pages_count: z.number().nullish(),
  ...usage,
});

export const crawlPagesSchema = z.looseObject({
  crawl_id: z.string().optional(),
  status: jobStatus.optional(),
  pages: z
    .array(
      z.looseObject({
        id: z.string().optional(),
        retrieve_id: z.string(),
        url: z.string(),
        is_external: z.boolean().nullish(),
      }),
    )
    .default([]),
  cursor: z.number().nullish(),
});

export const batchSchema = z.looseObject({
  id: z.string(),
  status: jobStatus,
  total_urls: z.number().nullish(),
  completed_urls: z.number().nullish(),
  ...usage,
});

export const batchItemsSchema = z.looseObject({
  items: z
    .array(
      z.looseObject({ custom_id: z.string(), retrieve_id: z.string().nullish(), url: z.string() }),
    )
    .default([]),
  cursor: z.number().nullish(),
});

export const retrieveSchema = z.looseObject({
  html_content: z.string().nullish(),
  markdown_content: z.string().nullish(),
  json_content: z.string().nullish(),
  size_exceeded: z.boolean().nullish(),
});

export const searchResponseSchema = z.looseObject({
  id: z.string(),
  query: z.string().optional(),
  result: z
    .looseObject({
      links: z
        .array(
          z.looseObject({
            url: z.string(),
            title: z.string().nullish(),
            description: z.string().nullish(),
            markdown_content: z.string().nullish(),
          }),
        )
        .default([]),
    })
    .nullish(),
  ...usage,
});

export const answerResponseSchema = z.looseObject({
  id: z.string(),
  task: z.string().optional(),
  result: z
    .looseObject({ json_content: z.string().nullish(), sources: z.array(z.string()).default([]) })
    .nullish(),
  ...usage,
});

export const monitorSchema = z.looseObject({
  id: z.string(),
  status: z.string(),
  query: z.string().optional(),
});

/** Webhook envelope for event.batch.completed / event.crawl.completed. Not signed by Olostep. */
export const webhookEventSchema = z.looseObject({
  id: z.string(),
  object: z.string(),
  timestamp: z.number().optional(),
  delivery_attempt: z.string().optional(),
  data: z.looseObject({ id: z.string(), status: z.string().optional() }),
});

export interface OlostepUsage {
  credits: number | null;
  costUsd: number | null;
}

export type ScrapeFormat = "html" | "markdown" | "text" | "json";
