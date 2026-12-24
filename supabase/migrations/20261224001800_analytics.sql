-- First-party, cookieless visitor analytics. Nothing is stored on the
-- visitor's device and no IP address is kept: a visitor is counted with a
-- hash of (daily secret, IP, browser) that changes every day, so nobody can
-- be followed from one day to the next. Written by the server only; admins
-- read summaries. Rows are deleted after 13 months by the daily job.

create table if not exists public.analytics_events (
  id            bigint generated always as identity primary key,
  created_at    timestamptz not null default now(),
  kind          text not null check (kind in ('pageview', 'event')),
  name          text not null check (char_length(name) between 1 and 200),
  referrer_host text check (referrer_host is null or char_length(referrer_host) <= 200),
  visitor       text check (visitor is null or char_length(visitor) <= 64),
  device        text check (device is null or device in ('mobile', 'tablet', 'desktop')),
  country       text check (country is null or char_length(country) <= 2),
  locale        text check (locale is null or locale in ('en', 'am'))
);
create index if not exists analytics_events_created_idx on public.analytics_events (created_at);
create index if not exists analytics_events_kind_name_idx on public.analytics_events (kind, name, created_at);

alter table public.analytics_events enable row level security;
create policy analytics_select_admin on public.analytics_events for select to authenticated
  using (public.is_admin());
revoke all on public.analytics_events from anon;
grant select on public.analytics_events to authenticated;
grant select, insert, delete on public.analytics_events to service_role;

-- Everything the admin Analytics page shows, in one call.
create or replace function public.analytics_summary(p_days int default 30)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_days  int := greatest(1, least(coalesce(p_days, 30), 400));
  v_since timestamptz := date_trunc('day', now()) - make_interval(days => v_days - 1);
  v_out   jsonb;
begin
  if not public.is_admin() then
    raise exception 'Admins only' using errcode = '42501';
  end if;

  with pv as (
    select * from public.analytics_events where kind = 'pageview' and created_at >= v_since
  ), ev as (
    select * from public.analytics_events where kind = 'event' and created_at >= v_since
  ), days as (
    select generate_series(v_since::date, now()::date, interval '1 day')::date as day
  )
  select jsonb_build_object(
    'days', v_days,
    'pageviews', (select count(*) from pv),
    -- a visitor is counted once per day (the hash changes daily)
    'visitors', (select count(*) from (select distinct created_at::date, visitor from pv where visitor is not null) x),
    'daily', (select coalesce(jsonb_agg(jsonb_build_object('day', d.day, 'visitors', coalesce(c.visitors, 0), 'pageviews', coalesce(c.pageviews, 0)) order by d.day), '[]')
                from days d
                left join (select created_at::date as day, count(distinct visitor) as visitors, count(*) as pageviews from pv group by 1) c on c.day = d.day),
    'pages', (select coalesce(jsonb_agg(x order by x.views desc), '[]') from (
                select name as path, count(*) as views, count(distinct (created_at::date, visitor)) as visitors
                  from pv group by name order by count(*) desc limit 15) x),
    'routes', (select coalesce(jsonb_agg(x order by x.views desc), '[]') from (
                select name as path, count(*) as views from pv where name like '/routes/%' group by name order by count(*) desc limit 12) x),
    'referrers', (select coalesce(jsonb_agg(x order by x.visits desc), '[]') from (
                select coalesce(referrer_host, 'Direct / none') as source, count(*) as visits
                  from pv group by 1 order by count(*) desc limit 10) x),
    'devices', (select coalesce(jsonb_agg(x order by x.visits desc), '[]') from (
                select coalesce(device, 'unknown') as device, count(*) as visits from pv group by 1) x),
    'countries', (select coalesce(jsonb_agg(x order by x.visits desc), '[]') from (
                select coalesce(country, '??') as country, count(*) as visits from pv group by 1 order by count(*) desc limit 10) x),
    'languages', (select coalesce(jsonb_agg(x order by x.visits desc), '[]') from (
                select coalesce(locale, 'en') as locale, count(*) as visits from pv group by 1) x),
    'funnel', jsonb_build_object(
      'visitors',     (select count(*) from (select distinct created_at::date, visitor from pv where visitor is not null) x),
      'signup_page',  (select count(*) from (select distinct created_at::date, visitor from pv where name = '/signup' and visitor is not null) x),
      'signups',      (select count(*) from ev where name = 'signup_completed'),
      'kyc',          (select count(*) from ev where name = 'kyc_submitted'),
      'items',        (select count(*) from ev where name = 'item_posted'),
      'trips',        (select count(*) from ev where name = 'trip_posted'),
      'bookings',     (select count(*) from ev where name = 'booking_created'),
      'paid',         (select count(*) from public.payments where held_at >= v_since)
    )
  ) into v_out;
  return v_out;
end $$;

revoke all on function public.analytics_summary(int) from public, anon;
grant execute on function public.analytics_summary(int) to authenticated;
