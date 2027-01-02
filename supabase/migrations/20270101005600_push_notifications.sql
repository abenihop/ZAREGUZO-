-- Phone notifications (web push). When a notification is written (a new
-- message, an accepted request, a payment…), the database asks the website
-- to send it to the member's phones. No outside account is needed: the keys
-- that sign the notifications are made by the website on first use and kept
-- in app_secrets, which only the server can read.

-- Private settings only the server (service role) can read.
create table if not exists public.app_secrets (
  key        text primary key check (char_length(key) between 2 and 60),
  value      text not null check (char_length(value) <= 2000),
  created_at timestamptz not null default now()
);
alter table public.app_secrets enable row level security;
revoke all on public.app_secrets from public, anon, authenticated;
grant all on public.app_secrets to service_role;

-- One row per phone or browser that turned notifications on.
create table if not exists public.push_subscriptions (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references public.users (id) on delete cascade,
  endpoint        text not null unique check (endpoint like 'https://%' and char_length(endpoint) <= 1000),
  p256dh          text not null check (char_length(p256dh) <= 200),
  auth            text not null check (char_length(auth) <= 100),
  device          text check (char_length(device) <= 120),
  created_at      timestamptz not null default now(),
  last_success_at timestamptz,
  failures        integer not null default 0
);
create index if not exists push_subscriptions_user_idx on public.push_subscriptions (user_id);
alter table public.push_subscriptions enable row level security;
-- Managed only through the website's API (which checks who is signed in).
revoke all on public.push_subscriptions from public, anon, authenticated;
grant all on public.push_subscriptions to service_role;

-- When each notification was last sent to phones. A chat thread's
-- notification is refreshed (created_at moves) for each new message, so
-- "pushed_at < created_at" means there's something new to send.
alter table public.notifications add column if not exists pushed_at timestamptz;
-- Existing notifications are history, not news: never send them.
update public.notifications set pushed_at = now() where pushed_at is null;
create index if not exists notifications_push_pending on public.notifications (created_at) where pushed_at is null;

-- Claims notifications waiting to be sent, so two senders never send the same one twice.
-- Anything older than 30 minutes is marked as handled without sending: a late alert is just noise.
create or replace function public.claim_pending_pushes(p_limit integer default 100)
returns table (id uuid, user_id uuid, type text, title text, body text, link text, metadata jsonb, created_at timestamptz, is_read boolean, locale text)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  update public.notifications n set pushed_at = now()
   where (n.pushed_at is null or n.pushed_at < n.created_at)
     and n.created_at < now() - interval '30 minutes';

  return query
  with c as (
    select n.id from public.notifications n
     where (n.pushed_at is null or n.pushed_at < n.created_at)
       and not n.is_read
       and exists (select 1 from public.push_subscriptions s where s.user_id = n.user_id)
     order by n.created_at
     limit greatest(1, least(p_limit, 500))
     for update skip locked
  ), u as (
    update public.notifications n set pushed_at = now() from c where n.id = c.id
    returning n.*
  )
  select u.id, u.user_id, u.type, u.title, u.body, u.link, u.metadata, u.created_at, u.is_read,
         coalesce(us.preferred_language::text, 'en')
    from u join public.users us on us.id = u.user_id
   where us.account_status = 'active';

  -- Members with no phone signed up: nothing to send, so mark as handled.
  update public.notifications n set pushed_at = now()
   where (n.pushed_at is null or n.pushed_at < n.created_at)
     and not exists (select 1 from public.push_subscriptions s where s.user_id = n.user_id);
end $$;
revoke all on function public.claim_pending_pushes(integer) from public, anon, authenticated;
grant execute on function public.claim_pending_pushes(integer) to service_role;

-- pg_net lets the database call the website. It's built into Supabase; if it
-- isn't available, the website still sends pending notifications whenever
-- its regular jobs run.
do $$
begin
  create extension if not exists pg_net;
exception when others then
  raise notice 'pg_net not available: %', sqlerrm;
end $$;

-- Pings the website's sender. The address and secret are saved by the
-- website itself the first time a member turns notifications on.
create or replace function public.notifications_push_ping()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_url text;
  v_secret text;
begin
  if not exists (select 1 from public.push_subscriptions where user_id = new.user_id) then
    return null;
  end if;
  select value into v_url from public.app_secrets where key = 'push_dispatch_url';
  select value into v_secret from public.app_secrets where key = 'push_dispatch_secret';
  if v_url is null or v_secret is null or to_regnamespace('net') is null then
    return null;
  end if;
  execute 'select net.http_post(url := $1, body := $2, headers := $3, timeout_milliseconds := 5000)'
    using v_url, jsonb_build_object('id', new.id), jsonb_build_object('Content-Type', 'application/json', 'X-Push-Secret', v_secret);
  return null;
exception when others then
  -- A phone alert must never block the change that caused it.
  raise warning 'push ping failed: %', sqlerrm;
  return null;
end $$;
revoke all on function public.notifications_push_ping() from public, anon, authenticated;

drop trigger if exists notifications_push_ping on public.notifications;
create trigger notifications_push_ping
  after insert or update of created_at on public.notifications
  for each row execute function public.notifications_push_ping();

-- For Admin → Setup check.
create or replace function public.push_health()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'pg_net', to_regnamespace('net') is not null,
    'configured', exists (select 1 from public.app_secrets where key = 'push_dispatch_url'),
    'devices', (select count(*) from public.push_subscriptions),
    'members', (select count(distinct user_id) from public.push_subscriptions),
    'last_sent', (select max(last_success_at) from public.push_subscriptions)
  );
$$;
revoke all on function public.push_health() from public, anon, authenticated;
grant execute on function public.push_health() to service_role;
