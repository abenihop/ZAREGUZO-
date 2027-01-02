-- Trust badges for travellers: deliveries completed, usual reply time and
-- "Top traveller". Only totals leave the database, never messages or names.
--
-- Reply time = median minutes a traveller takes to answer, over the last
-- 180 days, counting:
--   * chat: the first message of each turn from the other person, until the
--     traveller's next message (unanswered after 72 hours counts as 72 hours);
--   * booking requests: from the request until they accepted or declined.
-- Shown only once there are at least 3 of these.
--
-- Top traveller: at least 5 completed deliveries, 3+ reviews averaging 4.7
-- or more, no dispute decided against them in the last 12 months, and
-- (where known) usually replies within a day.

create or replace function public.traveller_trust(p_ids uuid[])
returns table (
  id uuid,
  deliveries_completed int,
  reply_minutes int,
  reply_samples int,
  top_traveller boolean
)
language sql stable security definer set search_path = public as $$
  with ids as (
    select distinct unnest(p_ids[1:200]) as id
  ),
  chat as (
    select m.match_id, m.sender_id, m.sent_at,
           lag(m.sender_id) over (partition by m.match_id order by m.sent_at) as prev_sender,
           mt.traveler_id
    from public.messages m
    join public.matches mt on mt.id = m.match_id
    where mt.traveler_id in (select id from ids)
      and m.sender_id is not null
      and m.sent_at > now() - interval '180 days'
  ),
  chat_waits as (
    select c.traveler_id as id,
           least(
             extract(epoch from (coalesce(
               (select min(r.sent_at) from public.messages r
                 where r.match_id = c.match_id and r.sender_id = c.traveler_id and r.sent_at > c.sent_at),
               case when c.sent_at < now() - interval '72 hours' then c.sent_at + interval '72 hours' end
             ) - c.sent_at)) / 60,
             72 * 60) as minutes
    from chat c
    where c.sender_id <> c.traveler_id
      and (c.prev_sender is null or c.prev_sender <> c.sender_id)
  ),
  request_waits as (
    select mt.traveler_id as id,
           extract(epoch from (coalesce(mt.declined_at, mt.accepted_at) - mt.created_at)) / 60 as minutes
    from public.matches mt
    where mt.traveler_id in (select id from ids)
      and mt.created_at > now() - interval '180 days'
      and (mt.declined_at is not null or mt.accepted_at > mt.created_at + interval '1 second')
  ),
  waits as (
    select w.id, w.minutes from chat_waits w where w.minutes is not null
    union all
    select w.id, w.minutes from request_waits w where w.minutes is not null and w.minutes >= 0
  ),
  replies as (
    select w.id, round(percentile_cont(0.5) within group (order by w.minutes))::int as minutes, count(*)::int as samples
    from waits w group by w.id
  ),
  stats as (
    select i.id,
      (select count(*) from public.matches m where m.traveler_id = i.id and m.status = 'delivered')::int as deliveries,
      p.avg_rating, p.review_count,
      exists (
        select 1 from public.disputes d join public.matches m on m.id = d.match_id
        where m.traveler_id = i.id and d.status = 'resolved_sender'
          and coalesce(d.resolved_at, d.opened_at) > now() - interval '12 months'
      ) as lost_dispute
    from ids i
    join public.public_profiles p on p.id = i.id
    where p.kyc_verified
  )
  select s.id, s.deliveries,
         case when r.samples >= 3 then r.minutes end,
         coalesce(r.samples, 0),
         s.deliveries >= 5 and s.review_count >= 3 and coalesce(s.avg_rating, 0) >= 4.7 and not s.lost_dispute
           and (coalesce(r.samples, 0) < 3 or r.minutes <= 24 * 60)
  from stats s left join replies r on r.id = s.id;
$$;

revoke all on function public.traveller_trust(uuid[]) from public;
grant execute on function public.traveller_trust(uuid[]) to anon, authenticated, service_role;

create index if not exists messages_match_sent_idx on public.messages (match_id, sent_at);

notify pgrst, 'reload schema';
