-- Members can switch between sender and traveller, so a profile is shown for
-- any active, ID-verified member who is a traveller or has posted a trip
-- (their trips can still be listed on Live Journeys).

create or replace function public.traveller_profile(p_id uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', u.id,
    'display_name', public.short_name(u.full_name),
    'country', u.country,
    'member_since', u.created_at,
    'deliveries_completed', (select count(*) from public.matches m where m.traveler_id = u.id and m.status = 'delivered'),
    'trips_completed', (select count(distinct m.trip_id) from public.matches m where m.traveler_id = u.id and m.status = 'delivered'),
    'avg_rating', (select round(avg(r.rating)::numeric, 1) from public.reviews r where r.reviewee_id = u.id and r.hidden_at is null),
    'review_count', (select count(*) from public.reviews r where r.reviewee_id = u.id and r.hidden_at is null),
    'rating_breakdown', (select coalesce(jsonb_object_agg(s.n, coalesce(c.cnt, 0)), '{}'::jsonb)
                           from generate_series(1, 5) s(n)
                           left join (select rating, count(*) cnt from public.reviews
                                       where reviewee_id = u.id and hidden_at is null group by rating) c on c.rating = s.n),
    'reviews', coalesce((
      select jsonb_agg(x order by x ->> 'created_at' desc) from (
        select jsonb_build_object(
          'id', r.id, 'rating', r.rating, 'comment', nullif(trim(r.comment), ''), 'created_at', r.created_at,
          'reviewer', public.short_name(ru.full_name),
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

notify pgrst, 'reload schema';
