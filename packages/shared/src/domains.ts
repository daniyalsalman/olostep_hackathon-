/**
 * Canonical domain for identity matching: lower-case host without a leading `www.`.
 * Accepts a URL or a bare host ("acme.com/path"). Returns null when no host can be parsed.
 */
export function domainOf(input: string | null | undefined): string | null {
  if (!input) return null;
  const raw = input.trim();
  if (!raw) return null;
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`);
    const host = url.hostname
      .toLowerCase()
      .replace(/^www\./, "")
      .replace(/\.$/, "");
    return host.includes(".") ? host : null;
  } catch {
    return null;
  }
}
