import { createHash } from "node:crypto";

/** Paths most likely to describe the business, in priority order. */
const KEY_PAGE_PATTERNS: RegExp[] = [
  /\/(about|about-us|company|who-we-are|our-story)(\/|$)/i,
  /\/(services|service|what-we-do|solutions)(\/|$)/i,
  /\/(products|product|shop|menu)(\/|$)/i,
  /\/(pricing|prices|plans|rates)(\/|$)/i,
  /\/(locations|location|areas|service-areas|find-us)(\/|$)/i,
  /\/(contact|contact-us)(\/|$)/i,
  /\/(team|our-team|staff|people)(\/|$)/i,
];

const hostKey = (host: string) => host.toLowerCase().replace(/^www\./, "");

function safeUrl(raw: string): URL | null {
  try {
    const u = new URL(raw);
    return u.protocol === "http:" || u.protocol === "https:" ? u : null;
  } catch {
    return null;
  }
}

/** Normalizes for deduplication: drops fragments, tracking params and trailing slashes. */
export function normalizeUrl(raw: string): string | null {
  const u = safeUrl(raw);
  if (!u) return null;
  u.hash = "";
  for (const key of [...u.searchParams.keys()]) {
    if (/^(utm_|fbclid|gclid|ref$)/i.test(key)) u.searchParams.delete(key);
  }
  let out = u.toString();
  if (u.pathname !== "/" && out.endsWith("/")) out = out.slice(0, -1);
  return out;
}

/** URLs on the business's own site (www-insensitive), normalized and deduplicated. */
export function sameSiteUrls(website: string, urls: string[]): string[] {
  const site = safeUrl(website);
  if (!site) return [];
  const host = hostKey(site.hostname);
  const out = new Set<string>();
  for (const raw of urls) {
    const u = safeUrl(raw);
    if (!u || hostKey(u.hostname) !== host) continue;
    const n = normalizeUrl(raw);
    if (n) out.add(n);
  }
  return [...out];
}

/** Homepage plus the highest-priority key pages, at most `max` in total. */
export function selectKeyPages(website: string, urls: string[], max = 6): string[] {
  const home = normalizeUrl(website);
  if (!home) return [];
  const picked = [home];
  for (const pattern of KEY_PAGE_PATTERNS) {
    if (picked.length >= max) break;
    const match = urls
      .filter((u) => !picked.includes(u))
      .filter((u) => pattern.test(safeUrl(u)?.pathname ?? ""))
      .sort((a, b) => a.length - b.length)[0];
    if (match) picked.push(match);
  }
  return picked.slice(0, max);
}

const SOCIAL_HOSTS: Record<string, RegExp> = {
  "linkedin.com": /^\/(company|in|school)\/[^/]+/i,
  "x.com": /^\/[A-Za-z0-9_]{1,15}$/,
  "twitter.com": /^\/[A-Za-z0-9_]{1,15}$/,
  "facebook.com": /^\/[^/]+$/,
  "instagram.com": /^\/[A-Za-z0-9_.]+$/,
  "youtube.com": /^\/(@[^/]+|channel\/[^/]+|c\/[^/]+|user\/[^/]+)/,
  "tiktok.com": /^\/@[^/]+$/,
};
const NOT_PROFILES =
  /^\/(share|sharer|intent|home|login|signup|hashtag|search|watch|p|reel)(\/|$|\.php)/i;

/** Social profile URLs linked from the site, canonicalized (https, no www, no query). */
export function extractSocialProfiles(links: string[]): string[] {
  const out = new Set<string>();
  for (const raw of links) {
    const u = safeUrl(raw);
    if (!u) continue;
    const host = hostKey(u.hostname).replace(/^(m|mobile)\./, "");
    const pattern = SOCIAL_HOSTS[host];
    const path = u.pathname.replace(/\/+$/, "");
    if (!pattern || NOT_PROFILES.test(path)) continue;
    const match = path.match(pattern);
    if (match) out.add(`https://${host}${match[0]}`);
  }
  return [...out];
}

export const contentHash = (text: string) => createHash("sha256").update(text).digest("hex");
