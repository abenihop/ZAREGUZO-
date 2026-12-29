-- One grouped count of bookable trips per route (open, flying today or
-- later, space left, verified and active traveller), for the "try a nearby
-- city" suggestions. Returns only city names and counts.
create or replace function public.open_route_counts()
returns table (departure_city text, destination_city text, travellers int)
language sql stable security definer set search_path = public as $$
  select t.departure_city, t.destination_city, count(distinct t.traveler_id)::int
  from public.trips t
  join public.users u on u.id = t.traveler_id
  where t.status = 'open' and t.remaining_kg > 0 and t.flight_date >= current_date
    and u.kyc_status = 'approved' and u.account_status = 'active'
  group by t.departure_city, t.destination_city
$$;
revoke all on function public.open_route_counts() from public;
grant execute on function public.open_route_counts() to anon, authenticated, service_role;

notify pgrst, 'reload schema';
