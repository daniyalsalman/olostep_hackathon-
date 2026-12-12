import type { z } from "zod";
import { OlostepError, toOlostepError } from "./errors";
import {
  answerResponseSchema,
  batchItemsSchema,
  batchSchema,
  crawlPagesSchema,
  crawlSchema,
  mapResponseSchema,
  monitorSchema,
  retrieveSchema,
  scrapeResponseSchema,
  searchResponseSchema,
  type OlostepUsage,
  type ScrapeFormat,
} from "./types";
import { assertPublicHttpUrl } from "./url-safety";

export interface OlostepClientOptions {
  apiKey: string;
  baseUrl?: string;
  /** Per-request timeout. Maps can take up to ~120 s per the docs. */
  timeoutMs?: number;
  maxRetries?: number;
  fetch?: typeof fetch;
  /** Injected for tests; defaults to setTimeout-based sleep. */
  sleep?: (ms: number) => Promise<void>;
  /** Called after every successful billable call, for usage tracking (Module 18). */
  onUsage?: (event: { operation: string; usage: OlostepUsage; resourceId: string }) => void;
}

export const DEFAULT_BASE_URL = "https://api.olostep.com";
const MAX_PAGES_GUARD = 1_000;

const usageOf = (r: {
  credits_consumed?: number | null;
  cost_usd?: number | null;
}): OlostepUsage => ({
  credits: r.credits_consumed ?? null,
  costUsd: r.cost_usd ?? null,
});

function extractPageTitle(input: {
  metadataTitle?: string | null;
  html?: string | null;
  markdown?: string | null;
}) {
  const metadataTitle = input.metadataTitle?.trim();
  if (metadataTitle) return metadataTitle;

  const htmlTitle = input.html
    ?.match(/<title\b[^>]*>([\s\S]*?)<\/title\s*>/i)?.[1]
    ?.replace(/<[^>]*>/g, "")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .trim();
  if (htmlTitle) return htmlTitle;

  const markdownTitle = input.markdown?.match(/^\s{0,3}#\s+(.+?)\s*#*\s*$/m)?.[1]?.trim();
  return markdownTitle || null;
}

/**
 * Thin, typed client for the documented Olostep REST API. Handles auth, timeouts, retries with
 * exponential backoff for retryable failures, response validation and pagination.
 */
export class OlostepClient {
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly fetchImpl: typeof fetch;
  private readonly sleep: (ms: number) => Promise<void>;

  constructor(private readonly options: OlostepClientOptions) {
    if (!options.apiKey) throw new Error("OlostepClient: apiKey is required");
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.timeoutMs = options.timeoutMs ?? 130_000;
    this.maxRetries = options.maxRetries ?? 3;
    this.fetchImpl = options.fetch ?? fetch;
    this.sleep = options.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
  }

  private async request<S extends z.ZodType>(
    schema: S,
    method: "GET" | "POST",
    path: string,
    init: {
      body?: unknown;
      query?: Record<string, string | number | undefined>;
      idempotencyKey?: string;
    } = {},
  ): Promise<z.infer<S>> {
    const url = new URL(`${this.baseUrl}${path}`);
    for (const [k, v] of Object.entries(init.query ?? {}))
      if (v !== undefined) url.searchParams.set(k, String(v));

    let attempt = 0;
    for (;;) {
      let res: Response;
      try {
        res = await this.fetchImpl(url, {
          method,
          headers: {
            authorization: `Bearer ${this.options.apiKey}`,
            accept: "application/json",
            ...(init.body !== undefined ? { "content-type": "application/json" } : {}),
            ...(init.idempotencyKey ? { "idempotency-key": init.idempotencyKey } : {}),
          },
          body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
          signal: AbortSignal.timeout(this.timeoutMs),
        });
      } catch (err) {
        const timeout =
          err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError");
        const error = new OlostepError(
          timeout
            ? `Olostep request timed out after ${this.timeoutMs}ms`
            : "Network error calling Olostep",
          0,
          timeout ? "client_timeout" : "network_error",
          true,
        );
        if (attempt++ < this.maxRetries) {
          await this.sleep(this.backoff(attempt));
          continue;
        }
        throw error;
      }

      const body: unknown = await res.json().catch(() => undefined);
      if (!res.ok) {
        const error = toOlostepError(res.status, body);
        if (error.retryable && attempt++ < this.maxRetries) {
          const retryAfter = Number(res.headers.get("retry-after"));
          await this.sleep(
            Number.isFinite(retryAfter) && retryAfter > 0
              ? retryAfter * 1000
              : this.backoff(attempt),
          );
          continue;
        }
        throw error;
      }
      const parsed = schema.safeParse(body);
      if (!parsed.success) {
        throw new OlostepError(
          `Unexpected Olostep response for ${method} ${path}`,
          res.status,
          "invalid_response",
          false,
        );
      }
      return parsed.data;
    }
  }

  /** Exponential backoff with full jitter: 1s, 2s, 4s… capped at 30s. */
  private backoff(attempt: number): number {
    const cap = Math.min(30_000, 1_000 * 2 ** (attempt - 1));
    return Math.round(cap / 2 + Math.random() * (cap / 2));
  }

  private track(
    operation: string,
    r: { id: string; credits_consumed?: number | null; cost_usd?: number | null },
  ) {
    this.options.onUsage?.({ operation, usage: usageOf(r), resourceId: r.id });
  }

  // ---------------------------------------------------------------------------------------------
  // Scrapes (synchronous)
  // ---------------------------------------------------------------------------------------------

  async scrape(input: {
    url: string;
    formats?: ScrapeFormat[];
    country?: string;
    removeImages?: boolean;
  }) {
    const url = assertPublicHttpUrl(input.url).toString();
    const r = await this.request(scrapeResponseSchema, "POST", "/v1/scrapes", {
      body: {
        url_to_scrape: url,
        formats: input.formats ?? ["markdown"],
        ...(input.country ? { country: input.country } : {}),
        ...(input.removeImages ? { remove_images: true } : {}),
      },
    });
    this.track("scrape", r);
    return {
      id: r.id,
      url,
      markdown: r.result?.markdown_content ?? null,
      html: r.result?.html_content ?? null,
      text: r.result?.text_content ?? null,
      title: extractPageTitle({
        metadataTitle: r.result?.page_metadata?.title,
        html: r.result?.html_content,
        markdown: r.result?.markdown_content,
      }),
      statusCode: r.result?.page_metadata?.status_code ?? null,
      links: r.result?.links_on_page ?? [],
      usage: usageOf(r),
    };
  }

  // ---------------------------------------------------------------------------------------------
  // Maps (synchronous, string cursor)
  // ---------------------------------------------------------------------------------------------

  /** Discovers site URLs, following cursors until `limit` URLs or the end. */
  async map(input: {
    url: string;
    searchQuery?: string;
    topN?: number;
    includeSubdomain?: boolean;
    limit?: number;
  }) {
    const url = assertPublicHttpUrl(input.url).toString();
    const limit = input.limit ?? 500;
    const urls: string[] = [];
    const usage: OlostepUsage = { credits: 0, costUsd: 0 };
    let cursor: string | undefined;
    const seen = new Set<string>();
    for (let page = 0; page < MAX_PAGES_GUARD && urls.length < limit; page++) {
      const r = await this.request(mapResponseSchema, "POST", "/v1/maps", {
        body: {
          url,
          ...(input.searchQuery ? { search_query: input.searchQuery } : {}),
          ...(input.topN ? { top_n: input.topN } : {}),
          ...(input.includeSubdomain !== undefined
            ? { include_subdomain: input.includeSubdomain }
            : {}),
          ...(cursor ? { cursor } : {}),
        },
      });
      this.track("map", r);
      usage.credits = (usage.credits ?? 0) + (r.credits_consumed ?? 0);
      usage.costUsd = (usage.costUsd ?? 0) + (r.cost_usd ?? 0);
      urls.push(...r.urls);
      if (!r.cursor) break;
      if (seen.has(r.cursor))
        throw new OlostepError("Olostep returned a repeated map cursor", 0, "cursor_loop", false);
      seen.add(r.cursor);
      cursor = r.cursor;
    }
    return { urls: [...new Set(urls)].slice(0, limit), usage };
  }

  // ---------------------------------------------------------------------------------------------
  // Crawls (async)
  // ---------------------------------------------------------------------------------------------

  async startCrawl(input: {
    startUrl: string;
    maxPages: number;
    maxDepth?: number;
    includeUrls?: string[];
    excludeUrls?: string[];
    webhookUrl?: string;
  }) {
    const r = await this.request(crawlSchema, "POST", "/v1/crawls", {
      body: {
        start_url: assertPublicHttpUrl(input.startUrl).toString(),
        max_pages: input.maxPages,
        ...(input.maxDepth !== undefined ? { max_depth: input.maxDepth } : {}),
        ...(input.includeUrls ? { include_urls: input.includeUrls } : {}),
        ...(input.excludeUrls ? { exclude_urls: input.excludeUrls } : {}),
        ...(input.webhookUrl ? { webhook: input.webhookUrl } : {}),
        scrape_options: { formats: ["markdown"] },
      },
    });
    return { id: r.id, status: r.status };
  }

  async getCrawl(id: string) {
    const r = await this.request(crawlSchema, "GET", `/v1/crawls/${encodeURIComponent(id)}`);
    if (r.status === "completed") this.track("crawl", r);
    return { id: r.id, status: r.status, pagesCount: r.pages_count ?? 0, usage: usageOf(r) };
  }

  /** Yields crawl pages (integer cursor starting at 0). Fetch content with `retrieve`. */
  async *crawlPages(id: string, pageSize = 100) {
    let cursor: number | null | undefined = 0;
    const seen = new Set<number>();
    for (let i = 0; i < MAX_PAGES_GUARD && cursor !== null && cursor !== undefined; i++) {
      if (seen.has(cursor))
        throw new OlostepError("Repeated crawl pages cursor", 0, "cursor_loop", false);
      seen.add(cursor);
      const r: z.infer<typeof crawlPagesSchema> = await this.request(
        crawlPagesSchema,
        "GET",
        `/v1/crawls/${encodeURIComponent(id)}/pages`,
        {
          query: { cursor, limit: pageSize },
        },
      );
      for (const p of r.pages)
        yield { url: p.url, retrieveId: p.retrieve_id, isExternal: p.is_external ?? false };
      cursor = r.cursor;
    }
  }

  // ---------------------------------------------------------------------------------------------
  // Batches (async)
  // ---------------------------------------------------------------------------------------------

  async startBatch(input: {
    items: { customId: string; url: string }[];
    webhookUrl?: string;
    idempotencyKey?: string;
  }) {
    if (input.items.length === 0) throw new Error("startBatch: items must not be empty");
    const r = await this.request(batchSchema, "POST", "/v1/batches", {
      body: {
        items: input.items.map((i) => ({
          custom_id: i.customId,
          url: assertPublicHttpUrl(i.url).toString(),
        })),
        ...(input.webhookUrl ? { webhook: input.webhookUrl } : {}),
      },
      idempotencyKey: input.idempotencyKey,
    });
    return { id: r.id, status: r.status };
  }

  async getBatch(id: string) {
    const r = await this.request(batchSchema, "GET", `/v1/batches/${encodeURIComponent(id)}`);
    if (r.status === "completed") this.track("batch", r);
    return {
      id: r.id,
      status: r.status,
      total: r.total_urls ?? 0,
      completed: r.completed_urls ?? 0,
      usage: usageOf(r),
    };
  }

  async *batchItems(id: string, status?: "completed" | "failed") {
    let cursor: number | undefined;
    const seen = new Set<number>();
    for (let i = 0; i < MAX_PAGES_GUARD; i++) {
      const r = await this.request(
        batchItemsSchema,
        "GET",
        `/v1/batches/${encodeURIComponent(id)}/items`,
        {
          query: { status, cursor, limit: 1000 },
        },
      );
      for (const item of r.items)
        yield { customId: item.custom_id, url: item.url, retrieveId: item.retrieve_id ?? null };
      if (r.cursor === null || r.cursor === undefined) return;
      if (seen.has(r.cursor))
        throw new OlostepError("Repeated batch items cursor", 0, "cursor_loop", false);
      seen.add(r.cursor);
      cursor = r.cursor;
    }
  }

  // ---------------------------------------------------------------------------------------------
  // Retrieve, searches, answers, monitors
  // ---------------------------------------------------------------------------------------------

  async retrieve(retrieveId: string, formats: ("markdown" | "html" | "json")[] = ["markdown"]) {
    const r = await this.request(retrieveSchema, "GET", "/v1/retrieve", {
      query: { retrieve_id: retrieveId, formats: formats.join(",") },
    });
    return {
      markdown: r.markdown_content ?? null,
      html: r.html_content ?? null,
      json: r.json_content ?? null,
      sizeExceeded: r.size_exceeded ?? false,
    };
  }

  async search(input: {
    query: string;
    limit?: number;
    includeDomains?: string[];
    excludeDomains?: string[];
    fastMode?: boolean;
  }) {
    const r = await this.request(searchResponseSchema, "POST", "/v1/searches", {
      body: {
        query: input.query,
        limit: input.limit ?? 10,
        ...(input.includeDomains ? { include_domains: input.includeDomains } : {}),
        ...(input.excludeDomains ? { exclude_domains: input.excludeDomains } : {}),
        ...(input.fastMode ? { fast_mode: true } : {}),
      },
    });
    this.track("search", r);
    return {
      id: r.id,
      links: (r.result?.links ?? []).map((l) => ({
        url: l.url,
        title: l.title ?? null,
        description: l.description ?? null,
        markdown: l.markdown_content ?? null,
      })),
      usage: usageOf(r),
    };
  }

  /** Source-backed research answer. Enrichment only, never a substitute for LLM measurement. */
  async answer(input: { task: string; jsonFormat?: Record<string, unknown> | string }) {
    const r = await this.request(answerResponseSchema, "POST", "/v1/answers", {
      body: { task: input.task, ...(input.jsonFormat ? { json_format: input.jsonFormat } : {}) },
    });
    this.track("answer", r);
    return {
      id: r.id,
      content: r.result?.json_content ?? null,
      sources: r.result?.sources ?? [],
      usage: usageOf(r),
    };
  }

  async createMonitor(input: {
    query: string;
    frequency?: string;
    webhookUrl?: string;
    includeUrls?: string[];
  }) {
    const r = await this.request(monitorSchema, "POST", "/v1/monitors", {
      body: {
        query: input.query,
        ...(input.frequency ? { frequency: input.frequency } : {}),
        ...(input.includeUrls ? { source_policy: { include_urls: input.includeUrls } } : {}),
        ...(input.webhookUrl ? { webhook: { url: input.webhookUrl } } : {}),
      },
    });
    return { id: r.id, status: r.status };
  }

  async getMonitor(id: string) {
    const r = await this.request(monitorSchema, "GET", `/v1/monitors/${encodeURIComponent(id)}`);
    return { id: r.id, status: r.status };
  }
}
