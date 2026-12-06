-- Supabase schema for rahfi.pro and consulting.rahfi.pro
--
-- Paste this whole file into the Supabase SQL editor and run it once. It is safe to run again:
-- every statement is guarded, and a run changes nothing that already matches.
--
-- It holds two things and nothing else:
--   1. The visitor counters the portfolio shows. Row-level security is on, and the anon key
--      gets exactly the verbs the site issues; no delete policy exists anywhere.
--   2. The rate limiter both sites call before they spend a model call, a mail, or a write.

-- 1. Visitor counters ----------------------------------------------------------------------

create table if not exists public.counters (
  id          bigserial primary key,
  name        text unique not null,
  value       integer default 0,
  updated_at  timestamptz default now()
);

create table if not exists public.daily_stats (
  id           bigserial primary key,
  date         date not null,
  counter_type text not null default 'visits',
  visits       integer default 0,
  updated_at   timestamptz default now(),
  unique (date, counter_type)
);

create table if not exists public.sessions (
  id         bigserial primary key,
  session_id text unique not null,
  created_at timestamptz default now()
);

create index if not exists idx_daily_stats_date    on public.daily_stats (date);
create index if not exists idx_sessions_session_id on public.sessions (session_id);
create index if not exists idx_counters_name       on public.counters (name);

insert into public.counters (name, value) values ('visitors', 0)
  on conflict (name) do nothing;
insert into public.counters (name, value) values ('project_views', 0)
  on conflict (name) do nothing;

alter table public.counters    enable row level security;
alter table public.daily_stats enable row level security;
alter table public.sessions    enable row level security;

-- The anon key is a secret held on the server, but these policies still decide what it can do if
-- it ever leaks. Each grants one verb the site actually issues.
do $$
begin
  if not exists (select 1 from pg_policies where tablename='counters' and policyname='counters_public_read') then
    create policy counters_public_read on public.counters for select to anon using (true);
  end if;
  if not exists (select 1 from pg_policies where tablename='counters' and policyname='counters_public_update') then
    create policy counters_public_update on public.counters for update to anon using (true) with check (true);
  end if;

  if not exists (select 1 from pg_policies where tablename='daily_stats' and policyname='daily_stats_public_read') then
    create policy daily_stats_public_read on public.daily_stats for select to anon using (true);
  end if;
  if not exists (select 1 from pg_policies where tablename='daily_stats' and policyname='daily_stats_public_insert') then
    create policy daily_stats_public_insert on public.daily_stats for insert to anon with check (true);
  end if;
  if not exists (select 1 from pg_policies where tablename='daily_stats' and policyname='daily_stats_public_update') then
    create policy daily_stats_public_update on public.daily_stats for update to anon using (true) with check (true);
  end if;

  if not exists (select 1 from pg_policies where tablename='sessions' and policyname='sessions_public_read') then
    create policy sessions_public_read on public.sessions for select to anon using (true);
  end if;
  if not exists (select 1 from pg_policies where tablename='sessions' and policyname='sessions_public_insert') then
    create policy sessions_public_insert on public.sessions for insert to anon with check (true);
  end if;
end $$;

-- 2. Rate limiter --------------------------------------------------------------------------
--
-- A serverless instance is replaced constantly, so an in-process counter resets before it ever
-- limits anyone. The count lives here instead. The sites store a SHA-256 digest of the
-- visitor's address, never the address.

create table if not exists public.site_rate_limit_events (
  id         bigserial primary key,
  bucket     text not null,
  key_hash   text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_site_rate_limit_events_lookup
  on public.site_rate_limit_events (bucket, key_hash, created_at desc);

-- The hard ceiling below counts one bucket across every visitor.
create index if not exists idx_site_rate_limit_events_bucket_created
  on public.site_rate_limit_events (bucket, created_at);

-- The cleanup on every call must touch only expired rows, since contact_verify has no ceiling.
create index if not exists idx_site_rate_limit_events_created
  on public.site_rate_limit_events (created_at);

-- No policy is created for this table, and none should be. The anon key reaches the limit only
-- through the function below, so the counter cannot be read, reset, or deleted from a browser
-- holding the anon key.
alter table public.site_rate_limit_events enable row level security;

revoke all on public.site_rate_limit_events from anon;
revoke all on public.site_rate_limit_events from authenticated;

-- The limits and the window are constants in here, not arguments, so a caller cannot choose its own.
--
-- Two limits apply to each bucket over the same one-hour window:
--   per visitor  what one address may spend: assistant 20, consulting 20, contact 3,
--                contact_verify 10, analytics 60
--   hard ceiling what every visitor together may spend, so a flood from many addresses, or one
--                caller choosing a new key each time, still stops: assistant 300, consulting 300,
--                contact 30, analytics 3000
-- Past either, the call is refused the same way. A ceiling can lock real visitors out of a bucket
-- until its window passes, which is the price of a cost that cannot run away.
-- contact_verify has no ceiling, on purpose: it is spent before the reCAPTCHA check, so any request
-- can spend it, and a ceiling would let failed requests lock the form for everyone. It only caps
-- the Google assessments one address can cause.
create or replace function public.check_site_rate_limit(p_bucket text, p_key_hash text)
returns table (allowed boolean, remaining integer, reset_seconds integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  c_window_seconds constant integer := 3600;
  v_limit          integer;
  v_ceiling        integer;
  v_used           integer;
  v_oldest         timestamptz;
  v_total          integer;
  v_oldest_total   timestamptz;
begin
  v_limit := case p_bucket
    when 'assistant' then 20
    when 'consulting' then 20
    when 'contact' then 3
    when 'contact_verify' then 10
    when 'analytics' then 60
  end;
  v_ceiling := case p_bucket
    when 'assistant' then 300
    when 'consulting' then 300
    when 'contact' then 30
    when 'analytics' then 3000
  end;

  -- An unknown bucket, or a key that is not a SHA-256 digest in hex, did not come from the sites.
  if v_limit is null or p_key_hash is null or p_key_hash !~ '^[0-9a-f]{64}$' then
    return query select false, 0, c_window_seconds;
    return;
  end if;

  -- Two requests in the same instant would otherwise both read the same counts. One lock per
  -- bucket serializes the callers of that bucket, which covers the ceiling as well.
  perform pg_advisory_xact_lock(hashtext('site_rate_limit:' || p_bucket));

  -- Removes the rows no window can still count, through the created_at index: a day covers every
  -- window that can still be open. Only a flood within one day can grow the table past that.
  delete from public.site_rate_limit_events where created_at < now() - interval '1 day';

  select count(*), min(created_at) into v_used, v_oldest
  from public.site_rate_limit_events
  where bucket = p_bucket
    and key_hash = p_key_hash
    and created_at >= now() - make_interval(secs => c_window_seconds);

  if v_used >= v_limit then
    return query select
      false,
      0,
      greatest(1, ceil(extract(epoch from
        (v_oldest + make_interval(secs => c_window_seconds)) - now()
      ))::integer);
    return;
  end if;

  if v_ceiling is not null then
    select count(*), min(created_at) into v_total, v_oldest_total
    from public.site_rate_limit_events
    where bucket = p_bucket
      and created_at >= now() - make_interval(secs => c_window_seconds);

    if v_total >= v_ceiling then
      return query select
        false,
        0,
        greatest(1, ceil(extract(epoch from
          (v_oldest_total + make_interval(secs => c_window_seconds)) - now()
        ))::integer);
      return;
    end if;
  end if;

  insert into public.site_rate_limit_events (bucket, key_hash) values (p_bucket, p_key_hash);
  return query select true, v_limit - v_used - 1, c_window_seconds;
end;
$$;

-- Only the anon role may call it. A function's execute right is granted to PUBLIC by default,
-- and Supabase also grants it to authenticated and service_role, so each is taken away.
revoke all on function public.check_site_rate_limit(text, text) from public;
revoke all on function public.check_site_rate_limit(text, text) from authenticated;
revoke all on function public.check_site_rate_limit(text, text) from service_role;
grant execute on function public.check_site_rate_limit(text, text) to anon;
