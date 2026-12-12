import {
  addSuggestedCompetitors,
  loadDiscoveryTarget,
  markJobCompleted,
  markJobFailed,
  markJobRunning,
  setJobProgress,
  writeAudit,
  type Database,
} from "@avp/database";
import type { OlostepClient } from "@avp/olostep";
import { domainOf } from "@avp/shared";
import type { Logger } from "pino";
import { errorInfo, PermanentJobError, toQueueError } from "../jobs/errors";
import type { JobInput } from "../jobs/queue-worker";
import {
  buildDiscoveryQueries,
  collectCandidates,
  scoreCandidates,
  type SearchHit,
} from "./candidates";

export interface DiscoveryDeps {
  db: Database;
  olostep: Pick<OlostepClient, "search">;
  log: Pick<Logger, "info" | "warn" | "error">;
}

export const RESULTS_PER_QUERY = 10;
export const MAX_SUGGESTIONS = 10;

/**
 * Competitor discovery (Module 06): search the web for the business's services, category and
 * name, collect business domains that recur across independent queries, and store them as
 * `suggested` competitors with their evidence for the customer to approve or reject.
 */
export async function runCompetitorDiscovery(deps: DiscoveryDeps, input: JobInput) {
  const { db, olostep, log } = deps;
  const target = await loadDiscoveryTarget(db, input.jobId, input.workspaceId);
  if (!target) throw new PermanentJobError("JOB_NOT_FOUND", "Discovery job or business not found");
  if (target.status === "completed" || target.status === "cancelled") {
    return { skipped: true as const };
  }

  try {
    if (target.deletedAt) throw new PermanentJobError("BUSINESS_DELETED", "Business was deleted");
    await markJobRunning(db, input.jobId);

    const ownDomain = domainOf(target.website);
    const queries = buildDiscoveryQueries(target);
    const results: { query: (typeof queries)[number]; hits: SearchHit[] }[] = [];
    let credits = 0;
    let lastError: unknown;
    for (const [i, query] of queries.entries()) {
      try {
        const r = await olostep.search({
          query: query.query,
          limit: RESULTS_PER_QUERY,
          ...(ownDomain ? { excludeDomains: [ownDomain] } : {}),
        });
        credits += r.usage.credits ?? 0;
        results.push({ query, hits: r.links.map((l) => ({ url: l.url, title: l.title })) });
      } catch (err) {
        lastError = err;
        log.warn({ jobId: input.jobId, err: errorInfo(err) }, "discovery search failed");
      }
      await setJobProgress(db, input.jobId, ((i + 1) / queries.length) * 80);
    }
    if (results.length === 0 && lastError) throw lastError;

    const scored = scoreCandidates(
      collectCandidates(results, {
        ownDomain,
        knownDomains: target.known.flatMap((k) => (k.domain ? [k.domain] : [])),
        knownNames: [...target.known.map((k) => k.name), target.name],
      }),
      MAX_SUGGESTIONS,
    );
    const added = await addSuggestedCompetitors(
      db,
      { workspaceId: input.workspaceId, businessId: target.businessId, jobId: input.jobId },
      scored.map((c) => ({
        name: c.name,
        website: c.website,
        domain: c.domain,
        confidence: c.confidence,
        relationshipType: c.relationshipType,
        evidence: c.hits.map((h) => ({
          observationType: "search_result",
          observationData: { query: h.query, url: h.url, title: h.title },
        })),
      })),
    );

    const output = {
      queries: queries.length,
      searchesFailed: queries.length - results.length,
      candidates: scored.length,
      suggestionsAdded: added,
      olostepCredits: credits,
    };
    await markJobCompleted(db, input.jobId, output);
    await writeAudit(db, {
      workspaceId: input.workspaceId,
      action: "competitors.discovery_completed",
      resourceType: "business",
      resourceId: target.businessId,
      metadata: { jobId: input.jobId, ...output },
    });
    log.info({ jobId: input.jobId, ...output }, "competitor discovery completed");
    return { skipped: false as const, ...output };
  } catch (err) {
    const info = errorInfo(err);
    const final = !info.retryable || input.attempt >= input.maxAttempts;
    await markJobFailed(db, input.jobId, info, final);
    log.error({ jobId: input.jobId, err: info, final }, "competitor discovery failed");
    throw toQueueError(err, info);
  }
}
