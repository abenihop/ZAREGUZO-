-- Unread chat emails: when a chat message stays unread for 15 minutes, the
-- recipient gets one email (no message text, just who wrote and a link).
-- At most one email per conversation per person per hour; messages that
-- arrive in between are included in the next one.

alter table public.messages add column if not exists notified_at timestamptz;

create table if not exists public.chat_email_log (
  match_id uuid not null references public.matches (id) on delete cascade,
  recipient_id uuid not null references public.users (id) on delete cascade,
  last_sent_at timestamptz not null default now(),
  primary key (match_id, recipient_id)
);
alter table public.chat_email_log enable row level security;
revoke all on public.chat_email_log from anon, authenticated;
grant all on public.chat_email_log to service_role;

create index if not exists messages_unread_idx on public.messages (sent_at) where read_at is null and notified_at is null;

create or replace function public.claim_unread_chat_emails(p_minutes integer default 15, p_throttle_minutes integer default 60)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v jsonb;
begin
  with unread as (
    select m.id, m.match_id, m.sender_id as author_id,
           case when m.sender_id = mt.sender_id then mt.traveler_id else mt.sender_id end as recipient_id
      from public.messages m
      join public.matches mt on mt.id = m.match_id
     where m.read_at is null
       and m.notified_at is null
       and m.sent_at < now() - make_interval(mins => p_minutes)
       and m.sent_at > now() - interval '3 days'
       and mt.status not in ('cancelled', 'refunded')
  ), groups as (
    select u.match_id, u.recipient_id, (array_agg(u.author_id))[1] as author_id, count(*)::int as n, array_agg(u.id) as ids
      from unread u
      join public.users r on r.id = u.recipient_id and r.account_status = 'active'
      left join public.chat_email_log l on l.match_id = u.match_id and l.recipient_id = u.recipient_id
     where l.last_sent_at is null or l.last_sent_at < now() - make_interval(mins => p_throttle_minutes)
     group by u.match_id, u.recipient_id
  ), upd as (
    update public.messages set notified_at = now()
     where id in (select unnest(ids) from groups)
    returning 1
  ), logged as (
    insert into public.chat_email_log (match_id, recipient_id, last_sent_at)
    select match_id, recipient_id, now() from groups
    on conflict (match_id, recipient_id) do update set last_sent_at = excluded.last_sent_at
    returning 1
  )
  select coalesce(jsonb_agg(jsonb_build_object('match_id', match_id, 'recipient_id', recipient_id, 'author_id', author_id, 'count', n)), '[]'::jsonb)
    into v
    from groups;
  return v;
end;
$$;
revoke all on function public.claim_unread_chat_emails(integer, integer) from public, anon, authenticated;
grant execute on function public.claim_unread_chat_emails(integer, integer) to service_role;

notify pgrst, 'reload schema';
