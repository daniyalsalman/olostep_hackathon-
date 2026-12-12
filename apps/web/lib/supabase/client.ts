"use client";

import { createBrowserClient } from "@supabase/ssr";

/**
 * Browser Supabase client (publishable key only). NEXT_PUBLIC_* values are inlined at build time,
 * so they are read directly rather than through server-only env validation.
 */
export function createSupabaseBrowserClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("Supabase is not configured (NEXT_PUBLIC_SUPABASE_* missing).");
  return createBrowserClient(url, key);
}
