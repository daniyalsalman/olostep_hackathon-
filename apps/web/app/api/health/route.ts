import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/** Liveness probe. Dependency readiness checks are added with the database and queue phases. */
export function GET() {
  return NextResponse.json(
    { status: "ok", service: "web", timestamp: new Date().toISOString() },
    { headers: { "cache-control": "no-store" } },
  );
}
