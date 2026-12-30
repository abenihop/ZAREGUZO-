-- Booking requests: a sender asks, the traveller accepts (as asked, or with
-- a different weight or price) or declines, and only then does the sender
-- pay into escrow. Contact details stay hidden until the payment is held.
--
--   pending_traveller_approval → (accept) pending_payment → paid_escrow → …
--                              → (decline / withdraw / expire) cancelled
--
-- Space on the trip is reserved when the traveller accepts, not when the
-- sender asks, so several senders can ask for the same space. A traveller
-- may accept more than the space left; the trip grows to fit.
-- When a traveller offers to carry a parcel, that offer is already their
-- yes, so it still starts at pending_payment.

alter table public.matches
  add column if not exists requested_weight_kg numeric(6,2),
  add column if not exists requested_price     numeric(12,2),
  add column if not exists accepted_at          timestamptz,
  add column if not exists declined_at          timestamptz,
  add column if not exists decline_reason       text check (decline_reason is null or char_length(decline_reason) <= 300);

update public.matches
   set requested_weight_kg = coalesce(requested_weight_kg, agreed_weight_kg),
       requested_price     = coalesce(requested_price, agreed_price),
       accepted_at         = coalesce(accepted_at, created_at)
 where requested_weight_kg is null or accepted_at is null;

create index if not exists matches_pending_requests_idx on public.matches (traveler_id, created_at)
  where status = 'pending_traveller_approval';

-- ── Create: a sender's booking is a request ─────────────────────────
create or replace function public.create_match(p_trip_id uuid, p_item_id uuid, p_weight_kg numeric default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid      uuid := auth.uid();
  v_trip     public.trips;
  v_item     public.items;
  v_traveler public.users;
  v_sender   public.users;
  v_request  boolean;
  v_weight   numeric;
  v_price    numeric;
  v_match_id uuid;
begin
  if v_uid is null or not public.is_active_user() then
    raise exception 'Please sign in with an active account' using errcode = '42501';
  end if;

  select * into v_trip from public.trips where id = p_trip_id for update;
  select * into v_item from public.items where id = p_item_id for update;
  if v_trip.id is null or v_item.id is null then
    raise exception 'Trip or item not found' using errcode = 'P0002';
  end if;
  if v_uid not in (v_trip.traveler_id, v_item.sender_id) then
    raise exception 'You can only match your own trip or item' using errcode = '42501';
  end if;
  if v_trip.traveler_id = v_item.sender_id then
    raise exception 'You cannot match with yourself' using errcode = 'P0001';
  end if;
  v_request := v_uid = v_item.sender_id;

  select * into v_traveler from public.users where id = v_trip.traveler_id;
  select * into v_sender   from public.users where id = v_item.sender_id;

  if v_traveler.account_status <> 'active' or v_sender.account_status <> 'active' then
    raise exception 'One of the accounts is not active' using errcode = 'P0001';
  end if;
  if v_traveler.kyc_status <> 'approved' then
    raise exception 'The traveller has not completed ID verification yet' using errcode = 'P0001';
  end if;
  if not (v_traveler.visa_status_confirmed and v_traveler.route_document_valid_confirmed) then
    raise exception 'The traveller has not confirmed visa and route documents' using errcode = 'P0001';
  end if;
  if v_trip.status <> 'open' or v_trip.flight_date < current_date then
    raise exception 'This trip is no longer open' using errcode = 'P0001';
  end if;
  if v_item.status <> 'open' then
    raise exception 'This item is no longer open' using errcode = 'P0001';
  end if;
  if v_trip.remaining_kg <= 0 then
    raise exception 'This traveller has no space left' using errcode = 'P0001';
  end if;

  v_weight := coalesce(p_weight_kg, v_item.weight_kg);
  if v_weight <= 0 then
    raise exception 'Enter a weight above 0 kg' using errcode = '22023';
  end if;
  -- A sender may ask for more than is left (the traveller decides); a
  -- traveller's own offer has to fit.
  if not v_request and v_weight > v_trip.remaining_kg then
    raise exception 'Requested weight (% kg) exceeds the space left (% kg)', v_weight, v_trip.remaining_kg using errcode = 'P0001';
  end if;
  v_price := round(v_weight * v_trip.price_per_kg, 2);

  insert into public.matches (trip_id, item_id, traveler_id, sender_id, agreed_weight_kg, agreed_price, currency, status,
                              requested_weight_kg, requested_price, accepted_at)
  values (v_trip.id, v_item.id, v_trip.traveler_id, v_item.sender_id, v_weight, v_price, v_trip.currency,
          case when v_request then 'pending_traveller_approval' else 'pending_payment' end::public.match_status,
          v_weight, v_price, case when v_request then null else now() end)
  returning id into v_match_id;

  insert into public.match_codes (match_id, drop_off_code, collection_code)
  values (v_match_id, public.random_code6(), public.random_code6());

  insert into public.payments (match_id, payer_id, payee_id, amount, currency, status, platform_fee)
  values (v_match_id, v_item.sender_id, v_trip.traveler_id, v_price, v_trip.currency, 'pending',
          round(v_price * public.platform_fee_percent() / 100, 2));

  if not v_request then
    update public.trips
       set remaining_kg = remaining_kg - v_weight,
           status = case when remaining_kg - v_weight <= 0 then 'matched'::public.trip_status else status end
     where id = v_trip.id;
  end if;
  -- The parcel waits on this one request, so it can't be booked twice.
  update public.items set status = 'matched' where id = v_item.id;

  perform public.write_audit('match', v_match_id, case when v_request then 'booking_requested' else 'carry_offered' end,
    jsonb_build_object('weight_kg', v_weight, 'price', v_price, 'currency', v_trip.currency,
                       'space_left_kg', v_trip.remaining_kg, 'over_space', v_weight > v_trip.remaining_kg));
  return v_match_id;
end $$;

-- ── Traveller accepts (as asked or adjusted) or declines ────────────
create or replace function public.respond_to_booking_request(
  p_match_id uuid, p_accept boolean, p_weight_kg numeric default null, p_price numeric default null, p_reason text default null
) returns public.matches language plpgsql security definer set search_path = public as $$
declare
  v_uid    uuid := auth.uid();
  v_match  public.matches;
  v_trip   public.trips;
  v_me     public.users;
  v_weight numeric;
  v_price  numeric;
  v_extra  numeric;
  v_reason text;
begin
  if v_uid is null or not public.is_active_user() then
    raise exception 'Please sign in with an active account' using errcode = '42501';
  end if;
  select * into v_match from public.matches where id = p_match_id for update;
  if v_match.id is null or v_match.traveler_id <> v_uid then
    raise exception 'Booking not found' using errcode = 'P0002';
  end if;
  if v_match.status <> 'pending_traveller_approval' then
    raise exception 'This request has already been answered' using errcode = 'P0001';
  end if;

  if not coalesce(p_accept, false) then
    v_reason := nullif(btrim(coalesce(p_reason, '')), '');
    if v_reason is not null then
      if char_length(v_reason) > 300 then
        raise exception 'Keep the reason under 300 characters' using errcode = '22023';
      end if;
      -- No phone numbers or emails slipped in before payment.
      select masked_body into v_reason from public.mask_contact_info(v_reason);
    end if;
    update public.matches set status = 'cancelled', declined_at = now(), decline_reason = v_reason
     where id = v_match.id returning * into v_match;
    perform public.write_audit('match', v_match.id, 'request_declined', jsonb_build_object('reason', v_reason));
    return v_match;
  end if;

  select * into v_me from public.users where id = v_uid;
  if v_me.kyc_status <> 'approved' or not (v_me.visa_status_confirmed and v_me.route_document_valid_confirmed) then
    raise exception 'Verify your ID and confirm your documents before accepting' using errcode = 'P0001';
  end if;
  select * into v_trip from public.trips where id = v_match.trip_id for update;
  if v_trip.status not in ('open', 'matched') or v_trip.flight_date < current_date then
    raise exception 'This trip is no longer open' using errcode = 'P0001';
  end if;

  v_weight := round(coalesce(p_weight_kg, v_match.requested_weight_kg, v_match.agreed_weight_kg), 2);
  if v_weight <= 0 or v_weight > 100 then
    raise exception 'Enter a weight between 0.1 and 100 kg' using errcode = '22023';
  end if;
  v_price := round(coalesce(p_price,
               case when p_weight_kg is null then coalesce(v_match.requested_price, v_match.agreed_price) end,
               v_weight * v_trip.price_per_kg), 2);
  if v_price <= 0 or v_price > 1000000 then
    raise exception 'Enter a price above 0' using errcode = '22023';
  end if;

  -- Reserve the space now. Taking more than is left grows the trip.
  v_extra := greatest(v_weight - v_trip.remaining_kg, 0);
  if v_trip.available_kg + v_extra > 100 then
    raise exception 'A trip can carry at most 100 kg' using errcode = '22023';
  end if;
  if v_extra > 0 then
    -- trips_guard adds the extra to the space left as well
    update public.trips set available_kg = available_kg + v_extra where id = v_trip.id;
  end if;
  update public.trips
     set remaining_kg = remaining_kg - v_weight,
         status = case when remaining_kg - v_weight <= 0 then 'matched'::public.trip_status else 'open'::public.trip_status end
   where id = v_trip.id;

  update public.matches
     set status = 'pending_payment', agreed_weight_kg = v_weight, agreed_price = v_price, accepted_at = now()
   where id = v_match.id returning * into v_match;
  update public.payments
     set amount = v_price, platform_fee = round(v_price * public.platform_fee_percent() / 100, 2)
   where match_id = v_match.id and status = 'pending';

  perform public.write_audit('match', v_match.id,
    case when v_weight = v_match.requested_weight_kg and v_price = v_match.requested_price then 'request_accepted' else 'request_accepted_adjusted' end,
    jsonb_build_object('requested_kg', v_match.requested_weight_kg, 'requested_price', v_match.requested_price,
                       'agreed_kg', v_weight, 'agreed_price', v_price, 'currency', v_match.currency, 'trip_grew_kg', v_extra));
  return v_match;
end $$;
revoke all on function public.respond_to_booking_request(uuid, boolean, numeric, numeric, text) from public, anon;
grant execute on function public.respond_to_booking_request(uuid, boolean, numeric, numeric, text) to authenticated;

-- ── Guard: who may change what ──────────────────────────────────────
create or replace function public.matches_guard()
returns trigger language plpgsql set search_path = public as $$
declare
  v_uid uuid := auth.uid();
begin
  if tg_op = 'INSERT' then
    if not public.is_privileged_session() then
      raise exception 'Use create_match() to create a match' using errcode = '42501';
    end if;
    return new;
  end if;

  -- Invariant for everyone: delivered requires a collection handover.
  if new.status = 'delivered' and old.status <> 'delivered'
     and not exists (select 1 from public.handovers h where h.match_id = new.id and h.handover_type = 'collection') then
    raise exception 'A match can only be marked delivered after a collection handover' using errcode = 'P0001';
  end if;
  -- Nobody, admins included, takes payment before the traveller says yes.
  if old.status = 'pending_traveller_approval' and new.status not in ('pending_traveller_approval', 'pending_payment', 'cancelled') then
    raise exception 'The traveller has not accepted this request yet' using errcode = 'P0001';
  end if;

  if not public.is_privileged_session() and not public.is_admin() then
    if new.trip_id is distinct from old.trip_id or new.item_id is distinct from old.item_id
       or new.traveler_id is distinct from old.traveler_id or new.sender_id is distinct from old.sender_id
       or new.agreed_weight_kg is distinct from old.agreed_weight_kg or new.agreed_price is distinct from old.agreed_price
       or new.currency is distinct from old.currency or new.contact_revealed_at is distinct from old.contact_revealed_at
       or new.created_at is distinct from old.created_at
       or new.requested_weight_kg is distinct from old.requested_weight_kg or new.requested_price is distinct from old.requested_price
       or new.accepted_at is distinct from old.accepted_at or new.declined_at is distinct from old.declined_at
       or new.decline_reason is distinct from old.decline_reason then
      raise exception 'These match fields cannot be edited directly' using errcode = '42501';
    end if;
    if new.sender_contact_consent_at is distinct from old.sender_contact_consent_at
       and (v_uid <> old.sender_id or old.sender_contact_consent_at is not null) then
      raise exception 'Only the sender can give this consent' using errcode = '42501';
    end if;
    if new.traveler_contact_consent_at is distinct from old.traveler_contact_consent_at
       and (v_uid <> old.traveler_id or old.traveler_contact_consent_at is not null) then
      raise exception 'Only the traveller can give this consent' using errcode = '42501';
    end if;
    if new.status is distinct from old.status and not (
         (old.status in ('pending_traveller_approval', 'pending_payment') and new.status = 'cancelled')
      or (old.status = 'handed_to_traveler' and new.status = 'in_transit' and v_uid = old.traveler_id)
    ) then
      raise exception 'This status change is not allowed' using errcode = '42501';
    end if;
    -- A traveller closing a request is declining it; a sender is withdrawing it.
    if old.status = 'pending_traveller_approval' and new.status = 'cancelled' and v_uid = old.traveler_id then
      new.declined_at := now();
    end if;
  end if;

  -- Contact details are revealed once escrow is held AND both parties consent.
  if new.contact_revealed_at is null
     and new.sender_contact_consent_at is not null
     and new.traveler_contact_consent_at is not null
     and new.status in ('paid_escrow', 'handed_to_traveler', 'in_transit', 'delivered', 'disputed') then
    new.contact_revealed_at := now();
  end if;
  return new;
end $$;

-- ── After a status change: item, space, payment, audit ──────────────
create or replace function public.matches_after_update()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.contact_revealed_at is not null and old.contact_revealed_at is null then
    perform public.write_audit('match', new.id, 'contact_revealed', '{}'::jsonb);
  end if;
  if new.status is not distinct from old.status then
    return new;
  end if;

  -- Keep the item status in step with the match.
  update public.items set status = case new.status
      when 'pending_traveller_approval' then 'matched'
      when 'pending_payment'    then 'matched'
      when 'paid_escrow'        then 'matched'
      when 'handed_to_traveler' then 'in_transit'
      when 'in_transit'         then 'in_transit'
      when 'delivered'          then 'delivered'
      when 'disputed'           then 'disputed'
      else 'open'                                -- cancelled / refunded: sender can re-match
    end::public.item_status
  where id = new.item_id;

  if new.status = 'paid_escrow' and old.status = 'pending_payment' then
    perform public.write_audit('match', new.id, 'payment_held', jsonb_build_object('amount', new.agreed_price, 'currency', new.currency));
  end if;

  if new.status in ('cancelled', 'refunded') and old.status not in ('cancelled', 'refunded') then
    -- Give the reserved space back (a request never reserved any).
    if old.status <> 'pending_traveller_approval' then
      update public.trips t
         set remaining_kg = least(t.available_kg, t.remaining_kg + new.agreed_weight_kg),
             status = case when t.status = 'matched' then 'open'::public.trip_status else t.status end
       where t.id = new.trip_id;
    elsif new.declined_at is null and new.auto_cancelled_at is null then
      perform public.write_audit('match', new.id, 'request_withdrawn', '{}'::jsonb);
    end if;
    update public.payments set status = 'failed'
     where match_id = new.id and status = 'pending';
  end if;
  return new;
end $$;

-- ── Payments wait for the traveller's yes ───────────────────────────
create or replace function public.payments_wait_for_acceptance()
returns trigger language plpgsql set search_path = public as $$
begin
  if (new.status is distinct from old.status or new.method is distinct from old.method)
     and exists (select 1 from public.matches m where m.id = new.match_id and m.status = 'pending_traveller_approval') then
    raise exception 'The traveller has not accepted this request yet' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke all on function public.payments_wait_for_acceptance() from public, anon, authenticated;
drop trigger if exists payments_wait_for_acceptance on public.payments;
create trigger payments_wait_for_acceptance before update on public.payments
  for each row execute function public.payments_wait_for_acceptance();

-- ── Chat lines ──────────────────────────────────────────────────────
create or replace function public.matches_chat_system()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_traveller text := coalesce(public.first_name_of(new.traveler_id), 'Your traveller');
  v_city text;
  v_rcpt text;
  v_adjusted boolean;
begin
  if tg_op = 'INSERT' then
    if new.status = 'pending_traveller_approval' then
      perform public.chat_system(new.id, 'request_sent', 'Booking request sent.',
        jsonb_build_object('kg', new.requested_weight_kg, 'amount', new.requested_price, 'currency', new.currency));
    else
      perform public.chat_system(new.id, 'booking_created', 'Booking created.');
    end if;
    return null;
  end if;
  if new.status is not distinct from old.status then
    return null;
  end if;
  case new.status
    when 'pending_payment' then
      if old.status = 'pending_traveller_approval' then
        v_adjusted := new.agreed_weight_kg is distinct from new.requested_weight_kg or new.agreed_price is distinct from new.requested_price;
        perform public.chat_system(new.id, 'request_accepted',
          'Request accepted: ' || new.agreed_weight_kg || ' kg for ' || new.agreed_price || ' ' || new.currency || '.',
          jsonb_build_object('kg', new.agreed_weight_kg, 'amount', new.agreed_price, 'currency', new.currency, 'adjusted', v_adjusted));
      end if;
    when 'paid_escrow' then
      perform public.chat_system(new.id, 'payment_received', 'Payment received into escrow.');
    when 'handed_to_traveler' then
      perform public.chat_system(new.id, 'handed', v_traveller || ' has the parcel.', jsonb_build_object('name', v_traveller));
    when 'in_transit' then
      select destination_city into v_city from public.trips where id = new.trip_id;
      perform public.chat_system(new.id, 'flying', 'Traveller is flying to ' || coalesce(v_city, 'the destination') || '.', jsonb_build_object('city', v_city));
    when 'delivered' then
      select nullif(split_part(btrim(full_name), ' ', 1), '') into v_rcpt from public.match_recipients where match_id = new.id;
      perform public.chat_system(new.id, 'delivered',
        case when v_rcpt is null then 'Delivered — recipient collected the parcel.' else 'Delivered — ' || v_rcpt || ' collected the parcel.' end,
        case when v_rcpt is null then '{}'::jsonb else jsonb_build_object('name', v_rcpt) end);
    when 'cancelled', 'refunded' then
      -- After a dispute the "Dispute resolved" line already says what happened.
      if old.status = 'disputed' then return null; end if;
      if old.status = 'pending_traveller_approval' then
        if new.declined_at is not null then
          perform public.chat_system(new.id, 'request_declined', 'Request declined.', '{}'::jsonb, 'cancelled');
        elsif new.auto_cancelled_at is not null then
          perform public.chat_system(new.id, 'request_expired', 'Request expired — the traveller didn''t answer in time.', '{}'::jsonb, 'cancelled');
        else
          perform public.chat_system(new.id, 'request_withdrawn', 'Request withdrawn.', '{}'::jsonb, 'cancelled');
        end if;
      else
        perform public.chat_system(new.id, 'cancelled', 'Booking cancelled.', '{}'::jsonb, 'cancelled');
      end if;
    else
      null;
  end case;
  return null;
end $$;

-- ── Bell notifications ──────────────────────────────────────────────
create or replace function public.matches_notify()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_link text := '/dashboard/matches/' || new.id;
  v_route text := coalesce(public.route_label(new.trip_id), '');
  v_traveller text := coalesce(public.first_name_of(new.traveler_id), 'Your traveller');
  v_sender text := coalesce(public.first_name_of(new.sender_id), 'The sender');
  v_meta jsonb := jsonb_build_object('match_id', new.id, 'route', v_route);
  k text := 'match:' || new.id || ':';
begin
  if tg_op = 'INSERT' then
    if new.status = 'pending_traveller_approval' then
      perform public.notify(new.traveler_id, 'booking_request', 'New booking request', v_route, v_link || '#review',
        v_meta || jsonb_build_object('name', v_sender, 'kg', new.requested_weight_kg), k || 'requested');
    else
      perform public.notify(new.sender_id, 'new_match', 'New booking', v_route, v_link, v_meta || jsonb_build_object('name', v_traveller), k || 'created');
      perform public.notify(new.traveler_id, 'new_match', 'New booking', v_route, v_link, v_meta || jsonb_build_object('name', v_sender), k || 'created');
    end if;
    return null;
  end if;
  if new.status is not distinct from old.status then return null; end if;
  case new.status
    when 'pending_payment' then
      if old.status = 'pending_traveller_approval' then
        perform public.notify(new.sender_id, 'request_accepted', 'Your request was accepted', v_route, v_link || '#payment',
          v_meta || jsonb_build_object('name', v_traveller), k || 'accepted');
      end if;
    when 'paid_escrow' then
      perform public.notify(new.traveler_id, 'payment_held', 'Payment held in escrow', v_route, v_link, v_meta || jsonb_build_object('role', 'traveller'), k || 'paid');
      perform public.notify(new.sender_id, 'payment_held', 'Your payment is held in escrow', v_route, v_link, v_meta || jsonb_build_object('role', 'sender'), k || 'paid');
    when 'handed_to_traveler' then
      perform public.notify(new.sender_id, 'handed', v_traveller || ' has your parcel', v_route, v_link, v_meta || jsonb_build_object('name', v_traveller), k || 'handed');
    when 'delivered' then
      perform public.notify(new.sender_id, 'delivered', 'Your parcel was collected', v_route, v_link, v_meta, k || 'delivered');
    when 'cancelled', 'refunded' then
      if old.status = 'pending_traveller_approval' then
        if new.declined_at is not null then
          perform public.notify(new.sender_id, 'request_declined', 'Your request was declined', v_route, v_link,
            v_meta || jsonb_build_object('name', v_traveller), k || 'cancelled');
        elsif new.auto_cancelled_at is not null then
          perform public.notify(new.sender_id, 'request_expired', 'Your request expired', v_route, v_link, v_meta, k || 'cancelled');
          perform public.notify(new.traveler_id, 'request_expired', 'A request expired', v_route, v_link, v_meta, k || 'cancelled');
        else
          perform public.notify(new.traveler_id, 'request_withdrawn', 'A request was withdrawn', v_route, v_link,
            v_meta || jsonb_build_object('name', v_sender), k || 'cancelled');
        end if;
      elsif old.status <> 'disputed' then
        perform public.notify(new.sender_id, 'booking_cancelled', 'Booking cancelled', v_route, v_link, v_meta, k || 'cancelled');
        perform public.notify(new.traveler_id, 'booking_cancelled', 'Booking cancelled', v_route, v_link, v_meta, k || 'cancelled');
      end if;
    else null;
  end case;
  return null;
end $$;

-- ── Same status lists elsewhere: a request counts as a live booking ──
drop function if exists public.run_housekeeping(integer);
CREATE OR REPLACE FUNCTION public.trips_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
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
                    and m.status in ('pending_traveller_approval', 'pending_payment', 'paid_escrow', 'handed_to_traveler', 'in_transit', 'disputed'));
  if new.status is distinct from old.status then
    if new.status <> 'cancelled' or old.status not in ('open', 'matched') then
      raise exception 'You can only cancel a trip' using errcode = '42501';
    end if;
    if v_live then
      raise exception 'This trip has bookings or requests. Decline the requests and cancel unpaid bookings first, or contact support for paid ones.' using errcode = 'P0001';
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
end $function$;

CREATE OR REPLACE FUNCTION public.account_deletion_blockers(p_user uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select jsonb_build_object(
    'staff', (select role in ('admin', 'hub_staff') from public.users where id = p_user),
    'active_bookings', (
      select count(*) from public.matches m
       where (m.sender_id = p_user or m.traveler_id = p_user)
         and (m.status in ('pending_traveller_approval', 'pending_payment', 'paid_escrow', 'handed_to_traveler', 'in_transit', 'disputed')
              or (m.status = 'delivered' and exists (
                    select 1 from public.payments p where p.match_id = m.id and p.status in ('pending', 'held_in_escrow'))))),
    'open_disputes', (
      select count(*) from public.disputes d join public.matches m on m.id = d.match_id
       where (m.sender_id = p_user or m.traveler_id = p_user) and d.status in ('open', 'under_review'))
  );
$function$;

CREATE OR REPLACE FUNCTION public.my_referral_stats()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select jsonb_build_object(
    'joined',   count(*),
    'verified', count(*) filter (where u.kyc_status = 'approved'),
    'booked',   count(*) filter (where exists (
                  select 1 from public.matches m
                   where (m.sender_id = r.referred_id or m.traveler_id = r.referred_id)
                     and m.status not in ('pending_traveller_approval', 'pending_payment', 'cancelled')))
  )
  from public.referrals r join public.users u on u.id = r.referred_id
  where r.referrer_id = auth.uid();
$function$;

CREATE OR REPLACE FUNCTION public.get_match_codes(p_match_id uuid)
 RETURNS TABLE(drop_off_code text, collection_code text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select c.drop_off_code, c.collection_code
  from public.match_codes c
  join public.matches m on m.id = c.match_id
  where c.match_id = p_match_id
    and m.status not in ('pending_traveller_approval', 'pending_payment', 'cancelled', 'refunded')
    and (m.sender_id = auth.uid() or public.is_admin())
    and public.is_active_user();
$function$;

CREATE OR REPLACE FUNCTION public.run_housekeeping(p_payment_hours integer DEFAULT 48, p_request_hours integer DEFAULT 48)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_hours     int := greatest(coalesce(p_payment_hours, 48), 2);
  v_today     date := (now() at time zone 'utc')::date;
  v_trips     int;
  v_cancelled uuid[];
  v_pay_rem   uuid[];
  v_drop_rem  uuid[];
  v_req_hours int := greatest(coalesce(p_request_hours, 48), 2);
  v_expired   uuid[];
begin
  -- 0. Expire requests the traveller didn't answer in time (or whose flight has gone).
  with due as (
    select m.id
      from public.matches m
      join public.trips t on t.id = m.trip_id
     where m.status = 'pending_traveller_approval'
       and (m.created_at < now() - make_interval(hours => v_req_hours) or t.flight_date < v_today)
     for update of m skip locked
  ), upd as (
    update public.matches m set status = 'cancelled', auto_cancelled_at = now()
      from due where m.id = due.id
    returning m.id
  )
  select coalesce(array_agg(id), '{}') into v_expired from upd;
  if array_length(v_expired, 1) > 0 then
    insert into public.audit_log (entity_type, entity_id, action, performed_by, metadata)
    select 'match', id, 'request_expired', null, jsonb_build_object('after_hours', v_req_hours) from unnest(v_expired) id;
  end if;

  -- 1. Close past trips with nothing left to deliver.
  with closed as (
    update public.trips t set status = 'completed'
     where t.status in ('open', 'matched')
       and t.flight_date < v_today
       and not exists (
         select 1 from public.matches m
          where m.trip_id = t.id
            and m.status in ('pending_traveller_approval', 'pending_payment', 'paid_escrow', 'handed_to_traveler', 'in_transit', 'disputed'))
    returning t.id
  )
  select count(*) into v_trips from closed;

  -- 2. Cancel unpaid bookings (48 h, or the flight has gone).
  with due as (
    select m.id
      from public.matches m
      join public.trips t on t.id = m.trip_id
      left join public.payments p on p.match_id = m.id
     where m.status = 'pending_payment'
       and p.sender_reported_paid_at is null
       and (coalesce(m.accepted_at, m.created_at) < now() - make_interval(hours => v_hours) or t.flight_date < v_today)
     for update of m skip locked
  ), upd as (
    update public.matches m set status = 'cancelled', auto_cancelled_at = now()
      from due where m.id = due.id
    returning m.id
  )
  select coalesce(array_agg(id), '{}') into v_cancelled from upd;
  if array_length(v_cancelled, 1) > 0 then
    -- the trip may now be past and empty
    update public.trips t set status = 'completed'
     where t.status in ('open', 'matched') and t.flight_date < v_today
       and t.id in (select trip_id from public.matches where id = any (v_cancelled))
       and not exists (select 1 from public.matches m where m.trip_id = t.id
                        and m.status in ('pending_traveller_approval', 'pending_payment', 'paid_escrow', 'handed_to_traveler', 'in_transit', 'disputed'));
    insert into public.audit_log (entity_type, entity_id, action, performed_by, metadata)
    select 'match', id, 'auto_cancelled_unpaid', null, jsonb_build_object('after_hours', v_hours) from unnest(v_cancelled) id;
  end if;

  -- 3. Payment reminder: halfway through the window, once.
  with due as (
    select m.id
      from public.matches m
      join public.trips t on t.id = m.trip_id
      left join public.payments p on p.match_id = m.id
     where m.status = 'pending_payment'
       and m.payment_reminder_sent_at is null
       and p.sender_reported_paid_at is null
       and coalesce(m.accepted_at, m.created_at) < now() - make_interval(hours => v_hours / 2)
       and t.flight_date >= v_today
  ), upd as (
    update public.matches m set payment_reminder_sent_at = now() from due where m.id = due.id returning m.id
  )
  select coalesce(array_agg(id), '{}') into v_pay_rem from upd;

  -- 4. Drop-off reminder: flight is today or tomorrow and the parcel isn't with the traveller yet.
  with due as (
    select m.id
      from public.matches m
      join public.trips t on t.id = m.trip_id
     where m.status = 'paid_escrow'
       and m.dropoff_reminder_sent_at is null
       and t.flight_date between v_today and v_today + 1
  ), upd as (
    update public.matches m set dropoff_reminder_sent_at = now() from due where m.id = due.id returning m.id
  )
  select coalesce(array_agg(id), '{}') into v_drop_rem from upd;

  return jsonb_build_object(
    'trips_completed', v_trips,
    'cancelled', to_jsonb(v_cancelled),
    'expired_requests', to_jsonb(v_expired),
    'payment_reminders', to_jsonb(v_pay_rem),
    'dropoff_reminders', to_jsonb(v_drop_rem),
    'payment_hours', v_hours
  );
end $function$;

revoke all on function public.run_housekeeping(integer, integer) from public, anon, authenticated;
grant execute on function public.run_housekeeping(integer, integer) to service_role;

notify pgrst, 'reload schema';
