import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * The visitor counts. Visits and project clicks are counted per day in daily_stats, and each
 * also bumps its running total in counters. The anon key may do only what the policies in
 * supabase/schema.sql allow.
 */

/** The day as the table stores it: a UTC date. */
const utcToday = () => new Date().toISOString().slice(0, 10);

/** Six days ago through today, oldest first. */
function lastSevenDays(): string[] {
  const today = Date.parse(utcToday());
  return Array.from({ length: 7 }, (_, offset) =>
    new Date(today - (6 - offset) * 86_400_000).toISOString().slice(0, 10)
  );
}

function failIfError(error: { message: string } | null) {
  if (error) throw new Error(error.message);
}

async function dailyCounts(supabase: SupabaseClient, counterType: string): Promise<Map<string, number>> {
  // ponytail: one row a day, read whole, and PostgREST stops at its max-rows (1000 by default)
  // just as the old route did. A SQL sum when the history outgrows it.
  const { data, error } = await supabase
    .from("daily_stats")
    .select("date, visits")
    .eq("counter_type", counterType);
  failIfError(error);
  return new Map((data ?? []).map((row) => [row.date as string, (row.visits as number | null) ?? 0]));
}

/** Totals, today's visits, this week's project views, and the week's visits for the sparkline. */
export async function summary(supabase: SupabaseClient) {
  const [visits, views] = await Promise.all([
    dailyCounts(supabase, "visits"),
    dailyCounts(supabase, "project_views"),
  ]);
  const week = lastSevenDays();
  const sum = (counts: Map<string, number>) => [...counts.values()].reduce((total, value) => total + value, 0);

  return {
    visitors: sum(visits),
    projects: sum(views),
    delta24h: visits.get(week[6]) ?? 0,
    delta7d: week.reduce((total, day) => total + (views.get(day) ?? 0), 0),
    sparkline: week.map((day) => visits.get(day) ?? 0),
  };
}

/** Add one to a running total and to today's count. Returns the new running total. */
export async function increment(
  supabase: SupabaseClient,
  counterName: string,
  counterType: string
): Promise<number> {
  // ponytail: read-then-write, so two simultaneous visits can count as one, exactly as in the
  // old route. An SQL function if the numbers ever have to be exact.
  const stamp = new Date().toISOString();

  const counter = await supabase.from("counters").select("value").eq("name", counterName).maybeSingle();
  failIfError(counter.error);
  const total = ((counter.data?.value as number | null) ?? 0) + 1;
  failIfError((await supabase.from("counters").update({ value: total, updated_at: stamp }).eq("name", counterName)).error);

  const today = utcToday();
  const daily = await supabase
    .from("daily_stats")
    .select("id, visits")
    .eq("date", today)
    .eq("counter_type", counterType)
    .maybeSingle();
  failIfError(daily.error);

  if (!daily.data) {
    failIfError((await supabase.from("daily_stats").insert({ date: today, counter_type: counterType, visits: 1 })).error);
  } else {
    const visits = ((daily.data.visits as number | null) ?? 0) + 1;
    failIfError((await supabase.from("daily_stats").update({ visits, updated_at: stamp }).eq("id", daily.data.id)).error);
  }
  return total;
}

/** Record the session, and say whether it was new. The unique column makes this atomic. */
export async function isFirstVisit(supabase: SupabaseClient, session: string): Promise<boolean> {
  const { error } = await supabase.from("sessions").insert({ session_id: session });
  // 23505 is Postgres's unique violation: the session was counted before.
  if (error?.code === "23505") return false;
  failIfError(error);
  return true;
}
