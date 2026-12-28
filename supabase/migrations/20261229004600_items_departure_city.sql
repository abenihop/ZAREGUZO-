-- Both directions: items can say where the parcel leaves from, so senders can
-- post outbound parcels (e.g. Addis Ababa → London) as well as inbound ones.
-- Optional: older items have no departure city. Trips already have both cities,
-- and create_match never checked direction, so matching works either way.
alter table public.items
  add column if not exists departure_city text check (departure_city is null or char_length(departure_city) between 2 and 80);

create index if not exists items_route_idx on public.items (lower(departure_city), lower(destination_city)) where status = 'open';

-- The departure city, like the other details, can only change while the item is open.
create or replace function public.items_guard()
returns trigger language plpgsql set search_path = public as $$
declare
  v_user public.users;
begin
  if public.is_privileged_session() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    select * into v_user from public.users where id = auth.uid();
    if v_user.id is null or v_user.account_status <> 'active' then
      raise exception 'Your account is not active' using errcode = '42501';
    end if;
    if v_user.role <> 'sender' then
      raise exception 'Only senders can post items' using errcode = '42501';
    end if;
    if not new.prohibited_items_ack then
      raise exception 'Please confirm your item contains no prohibited items' using errcode = 'P0001';
    end if;
    new.sender_id := auth.uid();
    new.status := 'open';
    return new;
  end if;

  if public.is_admin() then
    return new;
  end if;
  if new.sender_id is distinct from old.sender_id then
    raise exception 'These item fields cannot be edited directly' using errcode = '42501';
  end if;
  -- Item details can change only while it is open (not part of a booking).
  if (new.description, new.weight_kg, new.departure_city, new.destination_city, new.preferred_date, new.declared_value, new.photo_urls, new.sender_note, new.prohibited_items_ack)
     is distinct from (old.description, old.weight_kg, old.departure_city, old.destination_city, old.preferred_date, old.declared_value, old.photo_urls, old.sender_note, old.prohibited_items_ack) then
    if old.status <> 'open' then
      raise exception 'This item is part of a booking and can no longer be edited' using errcode = 'P0001';
    end if;
    if not new.prohibited_items_ack then
      raise exception 'Please confirm your item contains no prohibited items' using errcode = 'P0001';
    end if;
  end if;
  if new.status is distinct from old.status and not (old.status = 'open' and new.status = 'cancelled') then
    raise exception 'You can only cancel an open item' using errcode = '42501';
  end if;
  return new;
end $$;

-- Parcels a traveller could carry: also match the departure city when the item has one.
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
    -- Items that name a departure city must leave from the trip's city.
    and (i.departure_city is null or lower(trim(i.departure_city)) = lower(trim(v_trip.departure_city)))
    and i.weight_kg <= v_trip.remaining_kg
    and (i.preferred_date is null or i.preferred_date >= v_trip.flight_date)
  order by i.created_at desc
  limit 50;
end $$;

revoke all on function public.open_items_for_trip(uuid) from public, anon;
grant execute on function public.open_items_for_trip(uuid) to authenticated;

notify pgrst, 'reload schema';
