-- Sender ratings: travellers rate the sender after delivery (stars, quick
-- tags such as "Packed well", optional comment). Ratings are now kept apart
-- by role: a member's traveller rating counts only reviews from bookings
-- they carried, and their sender rating only bookings they sent.
-- Sender profiles are visible to signed-in members only.

alter table public.reviews add column if not exists tags text[] not null default '{}';
alter table public.reviews drop constraint if exists reviews_tags_allowed;
alter table public.reviews add constraint reviews_tags_allowed check (
  cardinality(tags) <= 6 and tags <@ array[
    -- about a sender
    'packed_well', 'on_time', 'easy_to_reach', 'as_described', 'friendly',
    -- about a traveller
    'careful', 'good_updates']::text[]);

create or replace view public.public_profiles as
select
  u.id,
  trim(split_part(u.full_name, ' ', 1) ||
       coalesce(' ' || left(nullif(split_part(u.full_name, ' ', 2), ''), 1) || '.', '')) as display_name,
  u.role,
  u.country,
  (u.kyc_status = 'approved') as kyc_verified,
  r.avg_rating,
  coalesce(r.review_count, 0) as review_count,
  u.created_at as member_since,
  s.avg_rating as sender_avg_rating,
  coalesce(s.review_count, 0) as sender_review_count
from public.users u
left join (
  select r.reviewee_id, round(avg(r.rating)::numeric, 1) as avg_rating, count(*)::int as review_count
  from public.reviews r join public.matches m on m.id = r.match_id
  where r.hidden_at is null and m.traveler_id = r.reviewee_id group by r.reviewee_id
) r on r.reviewee_id = u.id
left join (
  select r.reviewee_id, round(avg(r.rating)::numeric, 1) as avg_rating, count(*)::int as review_count
  from public.reviews r join public.matches m on m.id = r.match_id
  where r.hidden_at is null and m.sender_id = r.reviewee_id group by r.reviewee_id
) s on s.reviewee_id = u.id
where u.account_status = 'active';

create or replace function public.traveller_profile(p_id uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', u.id,
    'display_name', public.short_name(u.full_name),
    'country', u.country,
    'member_since', u.created_at,
    'deliveries_completed', (select count(*) from public.matches m where m.traveler_id = u.id and m.status = 'delivered'),
    'trips_completed', (select count(distinct m.trip_id) from public.matches m where m.traveler_id = u.id and m.status = 'delivered'),
    'avg_rating', (select round(avg(r.rating)::numeric, 1) from public.reviews r join public.matches m on m.id = r.match_id
                    where r.reviewee_id = u.id and m.traveler_id = u.id and r.hidden_at is null),
    'review_count', (select count(*) from public.reviews r join public.matches m on m.id = r.match_id
                      where r.reviewee_id = u.id and m.traveler_id = u.id and r.hidden_at is null),
    'rating_breakdown', (select coalesce(jsonb_object_agg(s.n, coalesce(c.cnt, 0)), '{}'::jsonb)
                           from generate_series(1, 5) s(n)
                           left join (select r.rating, count(*) cnt from public.reviews r join public.matches m on m.id = r.match_id
                                       where r.reviewee_id = u.id and m.traveler_id = u.id and r.hidden_at is null group by r.rating) c on c.rating = s.n),
    'reviews', coalesce((
      select jsonb_agg(x order by x ->> 'created_at' desc) from (
        select jsonb_build_object(
          'id', r.id, 'rating', r.rating, 'comment', nullif(trim(r.comment), ''), 'created_at', r.created_at,
          'reviewer', public.short_name(ru.full_name), 'tags', to_jsonb(r.tags),
          'from', t.departure_city, 'to', t.destination_city) as x
          from public.reviews r
          join public.users ru on ru.id = r.reviewer_id
          join public.matches m on m.id = r.match_id
          join public.trips t on t.id = m.trip_id
         where r.reviewee_id = u.id and r.hidden_at is null and m.traveler_id = u.id
         order by r.created_at desc
         limit 30) q), '[]'::jsonb),
    'upcoming', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', t.id, 'from', t.departure_city, 'to', t.destination_city, 'flight_date', t.flight_date,
               'remaining_kg', t.remaining_kg, 'price_per_kg', t.price_per_kg, 'currency', t.currency)
             order by t.flight_date)
        from public.trips t
       where t.traveler_id = u.id and t.status = 'open' and t.flight_date >= current_date and t.remaining_kg > 0), '[]'::jsonb)
  )
  from public.users u
  where u.id = p_id and u.account_status = 'active' and u.kyc_status = 'approved'
    and u.role in ('traveler', 'sender')
    and (u.role = 'traveler' or exists (select 1 from public.trips t where t.traveler_id = u.id));
$$;


-- Sender profile (/senders/<id>), for signed-in members only.
create or replace function public.sender_profile(p_id uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', u.id,
    'display_name', public.short_name(u.full_name),
    'country', u.country,
    'kyc_verified', u.kyc_status = 'approved',
    'member_since', u.created_at,
    'parcels_delivered', (select count(*) from public.matches m where m.sender_id = u.id and m.status = 'delivered'),
    'avg_rating', (select round(avg(r.rating)::numeric, 1) from public.reviews r join public.matches m on m.id = r.match_id
                    where r.reviewee_id = u.id and m.sender_id = u.id and r.hidden_at is null),
    'review_count', (select count(*) from public.reviews r join public.matches m on m.id = r.match_id
                      where r.reviewee_id = u.id and m.sender_id = u.id and r.hidden_at is null),
    'tag_counts', (select coalesce(jsonb_object_agg(tag, cnt), '{}'::jsonb) from (
                     select tag, count(*) cnt from public.reviews r join public.matches m on m.id = r.match_id, unnest(r.tags) tag
                      where r.reviewee_id = u.id and m.sender_id = u.id and r.hidden_at is null group by tag) x),
    'reviews', coalesce((
      select jsonb_agg(x order by x ->> 'created_at' desc) from (
        select jsonb_build_object(
          'id', r.id, 'rating', r.rating, 'comment', nullif(trim(r.comment), ''), 'created_at', r.created_at,
          'tags', to_jsonb(r.tags), 'reviewer', public.short_name(ru.full_name),
          'from', t.departure_city, 'to', t.destination_city) as x
          from public.reviews r
          join public.users ru on ru.id = r.reviewer_id
          join public.matches m on m.id = r.match_id
          join public.trips t on t.id = m.trip_id
         where r.reviewee_id = u.id and r.hidden_at is null and m.sender_id = u.id
         order by r.created_at desc
         limit 30) q), '[]'::jsonb)
  )
  from public.users u
  where u.id = p_id and u.account_status = 'active' and u.role in ('traveler', 'sender')
    and auth.uid() is not null and public.is_active_user()
    and (exists (select 1 from public.items i where i.sender_id = u.id)
         or exists (select 1 from public.matches m where m.sender_id = u.id));
$$;
revoke all on function public.sender_profile(uuid) from public, anon;
grant execute on function public.sender_profile(uuid) to authenticated;

-- Open parcels for a traveller's trip now include the sender's id and rating.
drop function if exists public.open_items_for_trip(uuid);
create or replace function public.open_items_for_trip(p_trip_id uuid)
returns table (
  item_id uuid,
  description text,
  weight_kg numeric,
  photo_urls text[],
  preferred_date date,
  sender_name text,
  created_at timestamptz,
  sender_id uuid,
  sender_avg_rating numeric,
  sender_review_count integer
)
language plpgsql stable security definer set search_path = public as $$
declare
  v_trip public.trips;
begin
  if auth.uid() is null or not public.is_active_user() then
    raise exception 'Please sign in with an active account' using errcode = '42501';
  end if;
  select * into v_trip from public.trips where id = p_trip_id;
  if v_trip.id is null or v_trip.traveler_id <> auth.uid() then
    raise exception 'Trip not found' using errcode = 'P0002';
  end if;
  if v_trip.status <> 'open' or v_trip.flight_date < current_date or v_trip.remaining_kg <= 0 then
    return;
  end if;

  return query
  select i.id, i.description, i.weight_kg, i.photo_urls, i.preferred_date,
         p.display_name, i.created_at, i.sender_id, p.sender_avg_rating, p.sender_review_count
  from public.items i
  join public.public_profiles p on p.id = i.sender_id      -- active senders only
  where i.status = 'open'
    and i.sender_id <> v_trip.traveler_id
    and lower(trim(i.destination_city)) = lower(trim(v_trip.destination_city))
    and i.weight_kg <= v_trip.remaining_kg
    and (i.preferred_date is null or i.preferred_date >= v_trip.flight_date)
  order by i.created_at desc
  limit 50;
end $$;

revoke all on function public.open_items_for_trip(uuid) from public, anon;
grant execute on function public.open_items_for_trip(uuid) to authenticated;

notify pgrst, 'reload schema';
