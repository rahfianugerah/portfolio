import type { NextResponse } from "next/server";

import { apiError } from "@/lib/api-response";

/** What every POST route that takes a body checks before it trusts a byte of it. */

const MAX_BODY_BYTES = 64 * 1024;

const TOO_LARGE = "The request is too large.";

/** The host the browser typed: the first x-forwarded-host value, else host. */
export function requestHost(request: Request): string | null {
  const forwarded = request.headers.get("x-forwarded-host")?.split(",")[0].trim();
  return forwarded || request.headers.get("host");
}

/**
 * Whether the Origin names this site. The host is compared, not request.url: behind Vercel's
 * proxy request.url carries the deployment's internal host, while x-forwarded-host (or host,
 * locally) is the one the browser typed, and that is what its Origin header holds.
 */
function isFromThisSite(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;

  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    return false;
  }
  const host = requestHost(request);
  return host !== null && originHost === host;
}

/**
 * The request's JSON body, or the refusal to return: 413 over 64 KB, 415 unless the body is
 * JSON, 403 unless the browser sent it from this site. The body itself is `null` when it is
 * not valid JSON, and the route says what it makes of that.
 */
export async function readJsonBody(
  request: Request
): Promise<{ body: unknown } | { failure: NextResponse }> {
  if (Number(request.headers.get("content-length")) > MAX_BODY_BYTES) {
    return { failure: apiError(413, TOO_LARGE) };
  }
  const type = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (type !== "application/json") {
    return { failure: apiError(415, "The request must be JSON.") };
  }
  if (!isFromThisSite(request)) {
    return { failure: apiError(403, "This can only be sent from this site.") };
  }

  // A chunked body declares no length, so the text is measured as well.
  const text = await request.text();
  if (Buffer.byteLength(text) > MAX_BODY_BYTES) return { failure: apiError(413, TOO_LARGE) };

  try {
    return { body: JSON.parse(text) };
  } catch {
    return { body: null };
  }
}

/** Whether a JSON object carries a key the route does not take. Anything that is not an object is left to the route. */
export function hasUnknownKey(body: unknown, allowed: string[]): boolean {
  if (typeof body !== "object" || body === null || Array.isArray(body)) return false;
  return Object.keys(body).some((key) => !allowed.includes(key));
}

export const UNKNOWN_FIELD = "The request has a field this route does not take.";
