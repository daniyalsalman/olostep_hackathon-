/** Pages reachable without a session. Everything else (pages) requires sign-in. */
const PUBLIC_EXACT = new Set([
  "/",
  "/sign-in",
  "/sign-up",
  "/forgot-password",
  "/reset-password",
  "/check-email",
  // Marketing pages. They are public by design so a visitor can read the product
  // before creating an account.
  "/pricing",
  "/platform",
  "/industries",
  "/enterprise",
  "/resources",
  "/about",
  "/contact",
  "/security",
  "/privacy",
  "/terms",
]);
const PUBLIC_PREFIXES = ["/auth/"];

export function isPublicPath(pathname: string): boolean {
  return PUBLIC_EXACT.has(pathname) || PUBLIC_PREFIXES.some((p) => pathname.startsWith(p));
}

/** Where signed-in users land by default. */
export const APP_HOME = "/workspaces";
