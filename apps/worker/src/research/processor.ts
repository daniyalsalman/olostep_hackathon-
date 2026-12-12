import {
  addInferredIdentifiers,
  insertCrawledPage,
  loadResearchTarget,
  markJobCompleted,
  markJobFailed,
  markJobRunning,
  setJobProgress,
  upsertDiscoveredUrls,
  writeAudit,
  type Database,
} from "@avp/database";
import { OlostepError, type OlostepClient } from "@avp/olostep";
import type { Logger } from "pino";
import { contentHash, extractSocialProfiles, sameSiteUrls, selectKeyPages } from "./extract";

/** Errors that retrying cannot fix (bad input, missing business). The queue must not retry. */
export class PermanentJobError extends Error {
  constructor(
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "PermanentJobError";
  }
}

export interface ResearchDeps {
  db: Database;
  olostep: Pick<OlostepClient, "map" | "scrape">;
  log: Pick<Logger, "info" | "warn" | "error">;
}

export interface ResearchInput {
  jobId: string;
  workspaceId: string;
  /** 1-based attempt number and the queue's attempt limit, to know when a failure is final. */
  attempt: number;
  maxAttempts: number;
}

export const MAP_URL_LIMIT = 200;
export const MAX_KEY_PAGES = 6;
const SOCIAL_CONFIDENCE = 0.7;

/**
 * Business website research (spec Module 2): map the site, scrape key pages, store their content
 * with provenance, and add inferred identifiers. Inferred data is additive: user-provided values
 * are never modified. Idempotent per job: URLs upsert, identifiers deduplicate.
 */
export async function runBusinessResearch(deps: ResearchDeps, input: ResearchInput) {
  const { db, olostep, log } = deps;
  const target = await loadResearchTarget(db, input.jobId, input.workspaceId);
  if (!target) throw new PermanentJobError("JOB_NOT_FOUND", "Research job or business not found");
  if (target.status === "completed" || target.status === "cancelled") {
    return { skipped: true as const };
  }
  const scope = { workspaceId: input.workspaceId, businessId: target.businessId };

  try {
    if (target.deletedAt) throw new PermanentJobError("BUSINESS_DELETED", "Business was deleted");
    if (!target.website) {
      throw new PermanentJobError("NO_WEBSITE", "Add a website to the business profile first");
    }
    await markJobRunning(db, input.jobId);

    const mapped = await olostep.map({ url: target.website, limit: MAP_URL_LIMIT });
    const siteUrls = sameSiteUrls(target.website, mapped.urls);
    const discovered = await upsertDiscoveredUrls(
      db,
      { ...scope, jobId: input.jobId },
      siteUrls,
      "map",
    );
    await setJobProgress(db, input.jobId, 20);

    const pages = selectKeyPages(target.website, siteUrls, MAX_KEY_PAGES);
    const links: string[] = [];
    let scraped = 0;
    let credits = mapped.usage.credits ?? 0;
    let lastError: unknown;
    for (const [i, url] of pages.entries()) {
      try {
        const page = await olostep.scrape({ url, formats: ["markdown"] });
        credits += page.usage.credits ?? 0;
        links.push(...page.links);
        await insertCrawledPage(db, {
          ...scope,
          jobId: input.jobId,
          url: page.url,
          title: page.title,
          httpStatus: page.statusCode,
          markdown: page.markdown,
          contentHash: page.markdown ? contentHash(page.markdown) : null,
          providerResourceId: page.id,
        });
        scraped++;
      } catch (err) {
        lastError = err;
        log.warn({ jobId: input.jobId, url, err: errorInfo(err) }, "page scrape failed");
      }
      await setJobProgress(db, input.jobId, 20 + ((i + 1) / pages.length) * 70);
    }
    if (scraped === 0 && lastError) throw lastError;

    const socials = extractSocialProfiles([...links, ...mapped.urls]);
    const identifiersAdded = await addInferredIdentifiers(
      db,
      scope,
      socials.map((value) => ({
        identifierType: "social" as const,
        identifierValue: value,
        confidence: SOCIAL_CONFIDENCE,
      })),
    );

    const output = {
      urlsDiscovered: discovered,
      pagesScraped: scraped,
      pagesFailed: pages.length - scraped,
      identifiersAdded,
      olostepCredits: credits,
    };
    await markJobCompleted(db, input.jobId, output);
    await writeAudit(db, {
      workspaceId: input.workspaceId,
      action: "business.research_completed",
      resourceType: "business",
      resourceId: target.businessId,
      metadata: { jobId: input.jobId, ...output },
    });
    log.info({ jobId: input.jobId, ...output }, "business research completed");
    return { skipped: false as const, ...output };
  } catch (err) {
    const info = errorInfo(err);
    const final = !info.retryable || input.attempt >= input.maxAttempts;
    await markJobFailed(db, input.jobId, info, final);
    log.error({ jobId: input.jobId, err: info, final }, "business research failed");
    throw err instanceof PermanentJobError || info.retryable
      ? err
      : new PermanentJobError(info.code, info.message);
  }
}

function errorInfo(err: unknown): { code: string; message: string; retryable: boolean } {
  if (err instanceof PermanentJobError) {
    return { code: err.code, message: err.message, retryable: false };
  }
  if (err instanceof OlostepError) {
    return {
      code: err.code || `OLOSTEP_${err.status}`,
      message: err.message,
      retryable: err.retryable,
    };
  }
  return { code: "INTERNAL", message: "Unexpected error during research", retryable: true };
}
