-- ════════════════════════════════════════════════════════════════════
-- Zareguzo — 0600 · Parcels a traveller could carry
--
-- Items are private (RLS: owner, matched traveller, admin). For the
-- "traveller accepts an item" flow, a traveller may see a limited view of
-- open items that fit ONE of their own open trips: same destination,
-- weight within the space left. No sender contact details are returned.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.open_items_for_trip(p_trip_id uuid)
returns table (
  item_id uuid,
  description text,
  weight_kg numeric,
  photo_urls text[],
  preferred_date date,
  sender_name text,
  created_at timestamptz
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
         p.display_name, i.created_at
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
