-- Route alerts: a member saves a route (and optional dates and weight) and is
-- emailed when an ID-verified traveller posts a matching trip. Matching runs
-- right after a trip is posted and again every hour; each alert is told about
-- each trip once (route_alert_hits).

create table public.route_alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  departure_city text not null check (char_length(btrim(departure_city)) between 2 and 80),
  destination_city text not null default 'Addis Ababa' check (char_length(btrim(destination_city)) between 2 and 80),
  date_from date not null default current_date,
  date_to date,
  min_kg numeric(5, 1) check (min_kg is null or (min_kg > 0 and min_kg <= 100)),
  active boolean not null default true,
  notified_count integer not null default 0,
  last_notified_at timestamptz,
  created_at timestamptz not null default now(),
  check (date_to is null or date_to >= date_from)
);
create index route_alerts_user_idx on public.route_alerts (user_id, created_at desc);
create index route_alerts_active_idx on public.route_alerts (active) where active;

create table public.route_alert_hits (
  alert_id uuid not null references public.route_alerts (id) on delete cascade,
  trip_id uuid not null references public.trips (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (alert_id, trip_id)
);

alter table public.route_alerts enable row level security;
alter table public.route_alert_hits enable row level security;
revoke all on public.route_alert_hits from anon, authenticated;
revoke all on public.route_alerts from anon;
grant select, insert, update, delete on public.route_alerts to authenticated;
grant all on public.route_alerts, public.route_alert_hits to service_role;

create policy route_alerts_own_select on public.route_alerts for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());
create policy route_alerts_own_insert on public.route_alerts for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_active_user());
create policy route_alerts_own_update on public.route_alerts for update to authenticated
  using (user_id = (select auth.uid()) and public.is_active_user())
  with check (user_id = (select auth.uid()));
create policy route_alerts_own_delete on public.route_alerts for delete to authenticated
  using (user_id = (select auth.uid()));

-- Guard: at most 10 active alerts per member, no alert that has already
-- ended, and the matching counters are only changed by the system.
create or replace function public.route_alerts_guard()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    new.notified_count := 0;
    new.last_notified_at := null;
    new.created_at := now();
  elsif not public.is_privileged_session() then
    new.user_id := old.user_id;
    new.notified_count := old.notified_count;
    new.last_notified_at := old.last_notified_at;
    new.created_at := old.created_at;
  end if;
  new.departure_city := btrim(new.departure_city);
  new.destination_city := btrim(new.destination_city);
  if new.active and new.date_to is not null and new.date_to < current_date then
    raise exception 'This alert''s dates have already passed';
  end if;
  if new.active and (tg_op = 'INSERT' or not old.active)
     and (select count(*) from public.route_alerts a where a.user_id = new.user_id and a.active and a.id <> new.id) >= 10 then
    raise exception 'You can have up to 10 active route alerts';
  end if;
  return new;
end;
$$;
create trigger route_alerts_guard before insert or update on public.route_alerts
  for each row execute function public.route_alerts_guard();

-- Finds new matches, records them so each is sent once, and returns them.
-- p_trip limits matching to one newly posted trip; null checks all trips
-- posted in the last 14 days. Expired alerts are switched off first.
create or replace function public.claim_route_alert_hits(p_trip uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v jsonb;
begin
  update public.route_alerts set active = false
   where active and date_to is not null and date_to < current_date;

  with cand as (
    select a.id as alert_id, a.user_id, t.id as trip_id
      from public.route_alerts a
      join public.users u on u.id = a.user_id and u.account_status = 'active'
      join public.trips t
        on t.status = 'open'
       and t.remaining_kg > 0
       and t.flight_date >= current_date
       and t.created_at >= a.created_at
       and t.created_at > now() - interval '14 days'
       and t.traveler_id <> a.user_id
       and t.departure_city ilike '%' || replace(replace(replace(a.departure_city, '\', '\\'), '%', '\%'), '_', '\_') || '%'
       and t.destination_city ilike '%' || replace(replace(replace(a.destination_city, '\', '\\'), '%', '\%'), '_', '\_') || '%'
       and t.flight_date >= a.date_from
       and (a.date_to is null or t.flight_date <= a.date_to)
       and t.remaining_kg >= coalesce(a.min_kg, 0)
      join public.users tr on tr.id = t.traveler_id and tr.account_status = 'active' and tr.kyc_status = 'approved'
     where a.active and (p_trip is null or t.id = p_trip)
  ), ins as (
    insert into public.route_alert_hits (alert_id, trip_id)
    select alert_id, trip_id from cand
    on conflict do nothing
    returning alert_id, trip_id
  ), upd as (
    update public.route_alerts a
       set notified_count = a.notified_count + x.n, last_notified_at = now()
      from (select alert_id, count(*)::int as n from ins group by alert_id) x
     where a.id = x.alert_id
    returning a.id
  )
  select coalesce(jsonb_agg(jsonb_build_object('alert_id', c.alert_id, 'user_id', c.user_id, 'trip_id', c.trip_id)), '[]'::jsonb)
    into v
    from ins i
    join cand c on c.alert_id = i.alert_id and c.trip_id = i.trip_id;
  return v;
end;
$$;
revoke all on function public.claim_route_alert_hits(uuid) from public, anon, authenticated;
grant execute on function public.claim_route_alert_hits(uuid) to service_role;

notify pgrst, 'reload schema';
