import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Supabase with the anon key, for the route handlers only. The key is a secret held on the
 * server: the browser never receives it, and row-level security and the rate-limit function
 * decide what it may do even if it leaks.
 *
 * Read at request time, and null when either variable is missing, so a route can answer 503
 * with a sentence instead of the build or the first request crashing on a bare `!`. A new
 * client per call, because a value changed in Vercel must not be shadowed by one cached from
 * the first read.
 */
export function serverSupabase(): SupabaseClient | null {
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_ANON_KEY?.trim();
  if (!url || !key) return null;

  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
