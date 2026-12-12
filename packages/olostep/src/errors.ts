/** Normalized Olostep failure. `retryable` drives queue retry decisions. */
export class OlostepError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code: string,
    public readonly retryable: boolean,
  ) {
    super(message);
    this.name = "OlostepError";
  }
}

const RETRYABLE_CODES = new Set([
  "request_timeout",
  "scrape_poll_timeout",
  "upstream_error",
  "internal_server_error",
]);

/**
 * Olostep returns two error shapes: `{ error: { code, message } }` (scrapes, searches) and
 * RFC 7807-style `{ code, title, detail }` (batches). Both are mapped here.
 */
export function toOlostepError(status: number, body: unknown): OlostepError {
  const b = (body ?? {}) as Record<string, unknown>;
  const nested = (b.error ?? {}) as Record<string, unknown>;
  const code = String(
    nested.code ?? b.code ?? (status === 429 ? "rate_limited" : `http_${status}`),
  );
  const message = String(
    nested.message ?? b.detail ?? b.title ?? b.message ?? `Olostep request failed (${status})`,
  );
  const retryable = status === 429 || status >= 500 || RETRYABLE_CODES.has(code);
  return new OlostepError(message, status, code, retryable);
}
