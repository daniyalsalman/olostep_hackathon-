import { domainOf } from "@avp/shared";

/**
 * Pure candidate extraction for competitor discovery (Module 06). A candidate is a business
 * domain seen in search results; it is suggested only when several independent queries surface it,
 * so one stray mention never creates a competitor.
 */

/** Directories, social networks, marketplaces and publishers: sources, not competitors. */
const NON_COMPETITOR_DOMAINS = [
  "google.com",
  "bing.com",
  "yahoo.com",
  "duckduckgo.com",
  "wikipedia.org",
  "wikidata.org",
  "reddit.com",
  "quora.com",
  "medium.com",
  "substack.com",
  "facebook.com",
  "instagram.com",
  "linkedin.com",
  "twitter.com",
  "x.com",
  "tiktok.com",
  "youtube.com",
  "pinterest.com",
  "threads.net",
  "yelp.com",
  "tripadvisor.com",
  "yellowpages.com",
  "bbb.org",
  "angi.com",
  "thumbtack.com",
  "houzz.com",
  "nextdoor.com",
  "foursquare.com",
  "mapquest.com",
  "trustpilot.com",
  "glassdoor.com",
  "indeed.com",
  "crunchbase.com",
  "zoominfo.com",
  "bloomberg.com",
  "g2.com",
  "capterra.com",
  "getapp.com",
  "softwareadvice.com",
  "producthunt.com",
  "amazon.com",
  "ebay.com",
  "etsy.com",
  "apple.com",
  "forbes.com",
  "nytimes.com",
  "businessinsider.com",
  "techcrunch.com",
  "wsj.com",
  "cnn.com",
  "healthgrades.com",
  "zocdoc.com",
  "webmd.com",
  "clutch.co",
  "upwork.com",
  "fiverr.com",
];

export function isNonCompetitorDomain(domain: string) {
  const host = domain.toLowerCase().replace(/^www\./, "");
  return (
    NON_COMPETITOR_DOMAINS.some((d) => host === d || host.endsWith(`.${d}`)) ||
    /(^|[.-])(directory|directories|listings?|bizfinder|businessfinder)([.-]|$)/.test(host)
  );
}

/** Filters clear directory/search listing pages even when their domain is not in the host list. */
export function isNonCompetitorHit(hit: SearchHit) {
  const url = new URL(hit.url);
  if (isNonCompetitorDomain(domainOf(hit.url) ?? "")) return true;
  const path = url.pathname.toLowerCase();
  if (/(^|\/)(directory|directories|listings?)(\/|$)/.test(path)) return true;
  return /\b(directory|directories|business listings?|company listings?|list of (local )?businesses|local services marketplace)\b/i.test(
    hit.title ?? "",
  );
}

export interface DiscoveryQuery {
  query: string;
  kind: "service" | "category" | "alternatives";
}

export function buildDiscoveryQueries(target: {
  name: string;
  industry: string | null;
  category: string | null;
  country: string | null;
  services: string[];
  cities: string[];
  serviceAreas: string[];
}): DiscoveryQuery[] {
  const place = target.cities[0] ?? target.serviceAreas[0] ?? target.country ?? null;
  const at = place ? ` in ${place}` : "";
  const queries: DiscoveryQuery[] = [];
  for (const service of target.services.slice(0, 2)) {
    queries.push({ query: `best ${service}${at}`, kind: "service" });
  }
  const segment = target.category ?? target.industry;
  if (segment) queries.push({ query: `top ${segment} companies${at}`, kind: "category" });
  queries.push({ query: `${target.name} competitors`, kind: "alternatives" });
  queries.push({ query: `${target.name} alternatives`, kind: "alternatives" });
  return [...new Map(queries.map((q) => [q.query.toLowerCase(), q])).values()];
}

export interface SearchHit {
  url: string;
  title: string | null;
}

export interface Candidate {
  name: string;
  website: string;
  domain: string;
  queries: DiscoveryQuery[];
  hits: (SearchHit & { query: string })[];
}

/** Best-effort display name from result titles, falling back to the domain label. */
export function nameFromTitle(title: string | null, domain: string) {
  const label = domain.split(".")[0] ?? domain;
  const fallback = label.replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  if (!title) return fallback;
  const parts = title
    .split(/\s[|\-–—:·•]\s|\s[|·•]|[|·•]\s/)
    .map((p) => p.trim())
    .filter((p) => p.length >= 2 && p.length <= 60);
  const squash = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  const match = parts.find((p) => {
    const s = squash(p);
    return s.length > 0 && (s.includes(squash(label)) || squash(label).includes(s));
  });
  return match ?? fallback;
}

export function collectCandidates(
  results: { query: DiscoveryQuery; hits: SearchHit[] }[],
  exclude: { ownDomain: string | null; knownDomains: string[]; knownNames: string[] },
): Candidate[] {
  const known = new Set(exclude.knownDomains);
  const knownNames = new Set(exclude.knownNames.map((n) => n.toLowerCase()));
  const byDomain = new Map<string, Candidate>();
  for (const { query, hits } of results) {
    for (const hit of hits) {
      const domain = domainOf(hit.url);
      if (!domain || isNonCompetitorHit(hit) || known.has(domain)) continue;
      if (
        exclude.ownDomain &&
        (domain === exclude.ownDomain || domain.endsWith(`.${exclude.ownDomain}`))
      ) {
        continue;
      }
      let c = byDomain.get(domain);
      if (!c) {
        c = { name: "", website: `https://${domain}`, domain, queries: [], hits: [] };
        byDomain.set(domain, c);
      }
      if (!c.queries.some((q) => q.query === query.query)) c.queries.push(query);
      c.hits.push({ ...hit, query: query.query });
    }
  }
  return [...byDomain.values()]
    .map((c) => {
      const homepageHit = c.hits.find((h) => new URL(h.url).pathname.replace(/\/$/, "") === "");
      return { ...c, name: nameFromTitle((homepageHit ?? c.hits[0])?.title ?? null, c.domain) };
    })
    .filter((c) => !knownNames.has(c.name.toLowerCase()));
}

/** Requires at least two distinct queries; confidence grows with independent signals. */
export function scoreCandidates(candidates: Candidate[], max = 10) {
  return candidates
    .filter((c) => c.queries.length >= 2)
    .map((c) => ({
      ...c,
      confidence: Math.min(0.9, Math.round((0.3 + 0.15 * c.queries.length) * 100) / 100),
      relationshipType: c.queries.every((q) => q.kind === "alternatives")
        ? ("alternative" as const)
        : ("direct" as const),
    }))
    .sort((a, b) => b.queries.length - a.queries.length || a.domain.localeCompare(b.domain))
    .slice(0, max);
}
