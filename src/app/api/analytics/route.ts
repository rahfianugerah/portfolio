import { NextResponse } from "next/server";

import { UNAVAILABLE, apiError } from "@/lib/api-response";
import { increment, isFirstVisit, summary } from "@/lib/analytics";
import { hasUnknownKey, readJsonBody, UNKNOWN_FIELD } from "@/lib/request-guard";
import { spendAllowance } from "@/lib/site-rate-limit";
import { serverSupabase } from "@/lib/supabase-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };
const MAX_SESSION_LENGTH = 200;

const failed = (error: string, extra: Record<string, string> = {}, status = 500) =>
  NextResponse.json({ success: false, error, ...extra }, { status, headers: NO_STORE });

const unconfigured = () => {
  console.error("SUPABASE_URL or SUPABASE_ANON_KEY is not set");
  return UNAVAILABLE;
};

/** The visitor numbers. It changes nothing, so it takes no origin check. */
export async function GET() {
  const supabase = serverSupabase();
  if (!supabase) return failed(unconfigured(), { fallbackMessage: "Data Unavailable" }, 503);

  try {
    return NextResponse.json({ success: true, data: await summary(supabase) }, { headers: NO_STORE });
  } catch (error) {
    console.error("Analytics could not be read:", error instanceof Error ? error.message : error);
    return failed("Failed to fetch analytics", { fallbackMessage: "Data Unavailable" });
  }
}

/**
 * Counts something, so it goes through the request guard: `{"type": "visit", "session": "..."}`
 * counts a visit once per session and answers with the numbers, `{"type": "project-click"}`
 * counts a click. Any other type counts nothing.
 */
export async function POST(request: Request) {
  const read = await readJsonBody(request);
  if ("failure" in read) return read.failure;
  if (hasUnknownKey(read.body, ["type", "session"])) return apiError(400, UNKNOWN_FIELD);

  const { type, session } = (read.body ?? {}) as { type?: unknown; session?: unknown };
  if (type !== "visit" && type !== "project-click") return NextResponse.json({ success: true }, { headers: NO_STORE });
  if (type === "visit" && (typeof session !== "string" || session === "" || session.length > MAX_SESSION_LENGTH)) {
    return failed("A visit needs a session id.", {}, 400);
  }

  const supabase = serverSupabase();
  if (!supabase) return failed(unconfigured(), {}, 503);

  const limited = await spendAllowance(request, "analytics");
  if (limited) {
    limited.headers.set("Cache-Control", "no-store");
    return limited;
  }

  try {
    if (type === "project-click") {
      const projects = await increment(supabase, "project_views", "project_views");
      return NextResponse.json({ success: true, data: { visitors: 0, projects } }, { headers: NO_STORE });
    }

    const total = (await isFirstVisit(supabase, session as string)) ? await increment(supabase, "visitors", "visits") : null;
    const data = await summary(supabase);
    // The visit that was just counted is answered with the running total.
    if (total !== null) data.visitors = total;
    return NextResponse.json({ success: true, data }, { headers: NO_STORE });
  } catch (error) {
    console.error("Analytics could not be written:", error instanceof Error ? error.message : error);
    return failed(type === "visit" ? "Failed to fetch analytics" : "Failed to update analytics", {
      fallbackMessage: "Data Unavailable",
    });
  }
}
