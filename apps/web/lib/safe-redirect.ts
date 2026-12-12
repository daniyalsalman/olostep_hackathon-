import { APP_HOME } from "./auth-paths";

/**
 * Returns a same-origin relative path for post-auth redirects, or the fallback. Rejects absolute
 * URLs, protocol-relative `//host` and backslash tricks to prevent open redirects.
 */
export function safeNextPath(next: string | null | undefined, fallback = APP_HOME): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\"))
    return fallback;
  try {
    const url = new URL(next, "http://local.invalid");
    if (url.origin !== "http://local.invalid") return fallback;
    return url.pathname + url.search + url.hash;
  } catch {
    return fallback;
  }
}
