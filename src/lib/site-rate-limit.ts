import { createHash } from "node:crypto";
import type { NextResponse } from "next/server";

import { apiError, UNAVAILABLE } from "@/lib/api-response";
import { serverSupabase } from "@/lib/supabase-server";

/**
 * Per-visitor allowances, counted in Supabase because a serverless instance forgets. The limits
 * are constants inside public.check_site_rate_limit (supabase/schema.sql), not arguments, so
 * a caller cannot choose its own, and each bucket but contact_verify also has a ceiling across every visitor.
 */
export type Bucket = "assistant" | "contact" | "contact_verify" | "analytics";

/** The first entry of x-forwarded-for is the visitor: Vercel overwrites the header, so they cannot choose it. */
export function clientAddress(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  return forwarded ? forwarded.split(",")[0].trim() || "anonymous" : "anonymous";
}

/**
 * Spend one request from the visitor's hourly allowance. Null when it was allowed; otherwise
 * the 429 to return, or a 503 when the limiter cannot be read, which fails closed.
 */
export async function spendAllowance(request: Request, bucket: Bucket): Promise<NextResponse | null> {
  const supabase = serverSupabase();
  if (!supabase) {
    console.error(`Rate limit for ${bucket} could not be read: SUPABASE_URL or SUPABASE_ANON_KEY is not set`);
    return apiError(503, UNAVAILABLE);
  }

  // The address is hashed here so the database never holds a visitor's address.
  const keyHash = createHash("sha256").update(clientAddress(request)).digest("hex");
  const { data, error } = await supabase.rpc("check_site_rate_limit", {
    p_bucket: bucket,
    p_key_hash: keyHash,
  });
  const row = Array.isArray(data) ? data[0] : null;
  if (error || !row) {
    console.error(`Rate limit for ${bucket} could not be read:`, error?.message ?? "no row returned");
    return apiError(503, UNAVAILABLE);
  }

  if (!row.allowed) {
    const seconds = Number(row.reset_seconds) || 3600;
    return apiError(429, `Too many requests. Please come back in ${Math.ceil(seconds / 60)} minute(s).`, {
      "Retry-After": String(seconds),
    });
  }
  return null;
}
