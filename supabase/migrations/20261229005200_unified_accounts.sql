-- One account for sending and travelling. users.role ('sender' or
-- 'traveler') is now only the member's preferred starting view: any member
-- can post items and trips. Travelling still needs an approved ID (now also
-- to post a trip) and the visa / route-document confirmations; booking your
-- own trip with your own item stays blocked in create_match.

create or replace function public.is_member()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.current_app_role() in ('traveler', 'sender'), false);
$$;
revoke all on function public.is_member() from public;
grant execute on function public.is_member() to authenticated;

drop policy if exists trips_insert_own on public.trips;
create policy trips_insert_own on public.trips for insert to authenticated
  with check (public.is_active_user() and traveler_id = (select auth.uid()) and public.is_member() and public.current_user_kyc_approved());

drop policy if exists items_insert_own on public.items;
create policy items_insert_own on public.items for insert to authenticated
  with check (public.is_active_user() and sender_id = (select auth.uid()) and public.is_member() and public.current_user_kyc_approved());

-- Open parcels: any ID-verified member can browse them to offer to carry.
drop policy if exists items_select on public.items;
create policy items_select on public.items for select to authenticated
  using (public.is_active_user() and (
       sender_id = (select auth.uid())
    or public.is_admin()
    or (status = 'open' and public.is_member() and public.current_user_kyc_approved())
    or (public.is_hub_staff() and status in ('matched', 'in_transit', 'delivered', 'disputed'))
    or exists (select 1 from public.matches m where m.item_id = items.id and m.traveler_id = (select auth.uid()))
  ));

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
    if v_user.role not in ('traveler', 'sender') then
      raise exception 'Only members can post trips' using errcode = '42501';
    end if;
    if v_user.kyc_status <> 'approved' then
      raise exception 'Verify your ID to start posting trips and carrying parcels' using errcode = 'P0001';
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
    if v_user.role not in ('traveler', 'sender') then
      raise exception 'Only members can post items' using errcode = '42501';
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

notify pgrst, 'reload schema';
