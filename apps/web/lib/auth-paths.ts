/** Pages reachable without a session. Everything else (pages) requires sign-in. */
const PUBLIC_EXACT = new Set(["/", "/sign-in", "/sign-up", "/forgot-password", "/check-email"]);
const PUBLIC_PREFIXES = ["/auth/"];

export function isPublicPath(pathname: string): boolean {
  return PUBLIC_EXACT.has(pathname) || PUBLIC_PREFIXES.some((p) => pathname.startsWith(p));
}

/** Where signed-in users land by default. */
export const APP_HOME = "/workspaces";
