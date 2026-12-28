-- Editing and cancelling posts. Owners can change an item while it is
-- open, and a trip's route, date, price and note while nothing is booked
-- (spare space can still change, as before). Trips with unpaid bookings
-- can no longer be cancelled until those are cancelled. Every change is
-- recorded by the existing audit triggers.
create or replace function public.trips_guard()
returns trigger language plpgsql set search_path = public as $$
declare
  v_user public.users;
  v_live boolean;
begin
  if tg_op = 'INSERT' then
    if new.remaining_kg is null or not public.is_privileged_session() then
      new.remaining_kg := new.available_kg;
    end if;
    if public.is_privileged_session() then
      return new;
    end if;
    select * into v_user from public.users where id = auth.uid();
    if v_user.id is null or v_user.account_status <> 'active' then
      raise exception 'Your account is not active' using errcode = '42501';
    end if;
    if v_user.role <> 'traveler' then
      raise exception 'Only travellers can post trips' using errcode = '42501';
    end if;
    if not (v_user.visa_status_confirmed and v_user.route_document_valid_confirmed) then
      raise exception 'Please confirm your visa status and route documents before posting a trip' using errcode = 'P0001';
    end if;
    if new.flight_date < current_date then
      raise exception 'Flight date cannot be in the past' using errcode = '22023';
    end if;
    new.traveler_id := auth.uid();
    new.status := 'open';
    return new;
  end if;

  -- UPDATE
  if new.available_kg is distinct from old.available_kg then
    new.remaining_kg := old.remaining_kg + (new.available_kg - old.available_kg);
    if new.remaining_kg < 0 then
      raise exception 'Capacity cannot go below what is already booked' using errcode = '22023';
    end if;
  end if;
  if public.is_privileged_session() or public.is_admin() then
    return new;
  end if;
  if new.traveler_id is distinct from old.traveler_id
     or (new.remaining_kg is distinct from old.remaining_kg and new.available_kg is not distinct from old.available_kg) then
    raise exception 'These trip fields cannot be edited directly' using errcode = '42501';
  end if;
  v_live := exists (select 1 from public.matches m where m.trip_id = old.id
                    and m.status in ('pending_payment', 'paid_escrow', 'handed_to_traveler', 'in_transit', 'disputed'));
  if new.status is distinct from old.status then
    if new.status <> 'cancelled' or old.status not in ('open', 'matched') then
      raise exception 'You can only cancel a trip' using errcode = '42501';
    end if;
    if v_live then
      raise exception 'This trip has bookings. Cancel the unpaid ones first, or contact support for paid ones.' using errcode = 'P0001';
    end if;
  end if;
  -- Route, date, price and note can change only while nothing is booked.
  if (new.departure_city, new.destination_city, new.flight_date, new.airline, new.price_per_kg, new.currency, new.traveller_note)
     is distinct from (old.departure_city, old.destination_city, old.flight_date, old.airline, old.price_per_kg, old.currency, old.traveller_note) then
    if old.status <> 'open' or v_live then
      raise exception 'This trip has bookings, so only the spare space can be changed' using errcode = 'P0001';
    end if;
    if new.flight_date is distinct from old.flight_date and new.flight_date < current_date then
      raise exception 'Flight date cannot be in the past' using errcode = '22023';
    end if;
  end if;
  return new;
end $$;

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
  if (new.description, new.weight_kg, new.destination_city, new.preferred_date, new.declared_value, new.photo_urls, new.sender_note, new.prohibited_items_ack)
     is distinct from (old.description, old.weight_kg, old.destination_city, old.preferred_date, old.declared_value, old.photo_urls, old.sender_note, old.prohibited_items_ack) then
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

