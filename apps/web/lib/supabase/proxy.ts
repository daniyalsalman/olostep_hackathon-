import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { APP_HOME, isPublicPath } from "../auth-paths";
import { publicEnv } from "../public-env";

/**
 * Refreshes the Supabase session cookie on every request and redirects unauthenticated visitors
 * away from protected pages. API routes are not redirected; they answer 401 themselves.
 */
export async function updateSession(request: NextRequest): Promise<NextResponse> {
  let response = NextResponse.next({ request });
  const { pathname } = request.nextUrl;
  const isApi = pathname.startsWith("/api/");
  const hasAuthCookie = request.cookies.getAll().some((c) => c.name.startsWith("sb-"));

  let authenticated = false;
  if (hasAuthCookie) {
    const env = publicEnv();
    const supabase = createServerClient(
      env.NEXT_PUBLIC_SUPABASE_URL,
      env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      {
        cookies: {
          getAll: () => request.cookies.getAll(),
          setAll: (toSet) => {
            for (const { name, value } of toSet) request.cookies.set(name, value);
            response = NextResponse.next({ request });
            for (const { name, value, options } of toSet)
              response.cookies.set(name, value, options);
          },
        },
      },
    );
    // getClaims() validates the JWT and refreshes an expiring session (writing cookies above).
    const { data } = await supabase.auth.getClaims();
    authenticated = Boolean(data?.claims?.sub);
  }

  if (!authenticated && !isApi && !isPublicPath(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/sign-in";
    url.search = "";
    url.searchParams.set("next", pathname + request.nextUrl.search);
    return NextResponse.redirect(url);
  }
  // Signed-in visitors skip the landing and auth pages and go straight to the app.
  if (authenticated && (pathname === "/" || pathname === "/sign-in" || pathname === "/sign-up")) {
    const url = request.nextUrl.clone();
    url.pathname = APP_HOME;
    url.search = "";
    return NextResponse.redirect(url);
  }
  return response;
}
