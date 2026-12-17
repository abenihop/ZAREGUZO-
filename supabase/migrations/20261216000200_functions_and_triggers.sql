-- ════════════════════════════════════════════════════════════════════
-- Zareguzo — 0200 · Helper functions, guard triggers, business RPCs
--
-- Design:
--  • Reads are governed by RLS (0300).
--  • Multi-table business mutations (create match, handover, escrow,
--    disputes, KYC review) go through SECURITY DEFINER RPCs that check
--    the caller and every rule, so they cannot be bypassed from the client.
--  • Guard triggers stop clients editing protected columns directly.
--  • A few invariants are enforced for EVERYONE, including the service role:
--      - a match is 'delivered' only with a 'collection' handover;
--      - escrow is released only after collection + 72h + no open dispute.
-- ════════════════════════════════════════════════════════════════════

-- ── Session helpers ─────────────────────────────────────────────────

-- True when the statement is NOT running as an end user (service role,
-- postgres, or inside a SECURITY DEFINER function). Deliberately NOT
-- security definer, so current_user reflects the real caller.
create or replace function public.is_privileged_session()
returns boolean language sql stable set search_path = public as $$
  select current_user not in ('authenticated', 'anon');
$$;

create or replace function public.current_app_role()
returns public.user_role language sql stable security definer set search_path = public as $$
  select role from public.users where id = auth.uid() and account_status = 'active';
$$;

create or replace function public.is_active_user()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.users where id = auth.uid() and account_status = 'active');
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.current_app_role() = 'admin', false);
$$;

create or replace function public.is_hub_staff()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.current_app_role() = 'hub_staff', false);
$$;

create or replace function public.is_match_party(p_match_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.matches m
    where m.id = p_match_id and auth.uid() in (m.sender_id, m.traveler_id)
  );
$$;

-- Text variant for storage paths (never throws on a non-uuid folder name).
create or replace function public.is_match_party_text(p_match_id text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.matches m
    where m.id::text = p_match_id and auth.uid() in (m.sender_id, m.traveler_id)
  );
$$;

-- Who to credit in the audit log: the signed-in user, or an actor id the
-- server set for this transaction (service-role admin operations).
create or replace function public.current_actor_id()
returns uuid language sql stable set search_path = public as $$
  select coalesce(auth.uid(), nullif(current_setting('app.actor_id', true), '')::uuid);
$$;

-- Platform fee % — placeholder until commercially confirmed.
-- Override with: alter database postgres set app.platform_fee_percent = '12';
create or replace function public.platform_fee_percent()
returns numeric language sql stable set search_path = public as $$
  select coalesce(nullif(current_setting('app.platform_fee_percent', true), '')::numeric, 10);
$$;

create or replace function public.random_code6()
returns text language sql volatile set search_path = public as $$
  select lpad((abs(hashtextextended(gen_random_uuid()::text, 0)) % 1000000)::text, 6, '0');
$$;

-- ── updated_at ──────────────────────────────────────────────────────
create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger users_updated_at    before update on public.users    for each row execute function public.set_updated_at();
create trigger trips_updated_at    before update on public.trips    for each row execute function public.set_updated_at();
create trigger items_updated_at    before update on public.items    for each row execute function public.set_updated_at();
create trigger matches_updated_at  before update on public.matches  for each row execute function public.set_updated_at();
create trigger payments_updated_at before update on public.payments for each row execute function public.set_updated_at();

-- ── Audit log (generic) ─────────────────────────────────────────────
create or replace function public.write_audit(
  p_entity public.audit_entity_type, p_entity_id uuid, p_action text, p_metadata jsonb default '{}'::jsonb
) returns void language plpgsql security definer set search_path = public as $$
begin
  insert into public.audit_log (entity_type, entity_id, action, performed_by, metadata)
  values (p_entity, p_entity_id, p_action, public.current_actor_id(), coalesce(p_metadata, '{}'::jsonb));
end $$;

create or replace function public.audit_row_change()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_entity  public.audit_entity_type := tg_argv[0]::public.audit_entity_type;
  v_old     jsonb;
  v_new     jsonb;
  v_changes jsonb := '{}'::jsonb;
  v_key     text;
  v_action  text;
  -- never copy secrets or noisy columns into the log
  v_skip    text[] := array['updated_at', 'last_login_at', 'signature_data'];
begin
  if tg_op = 'INSERT' then
    v_new := to_jsonb(new) - v_skip;
    perform public.write_audit(v_entity, new.id, 'created', jsonb_build_object('row', v_new));
    return new;
  elsif tg_op = 'DELETE' then
    perform public.write_audit(v_entity, old.id, 'deleted', '{}'::jsonb);
    return old;
  end if;

  v_old := to_jsonb(old);
  v_new := to_jsonb(new);
  for v_key in select jsonb_object_keys(v_new) loop
    if v_key <> all (v_skip) and (v_old -> v_key) is distinct from (v_new -> v_key) then
      v_changes := v_changes || jsonb_build_object(v_key, jsonb_build_object('from', v_old -> v_key, 'to', v_new -> v_key));
    end if;
  end loop;

  if v_changes = '{}'::jsonb then
    return new;
  end if;

  v_action := case
    when v_changes ? 'status'         then 'status_changed'
    when v_changes ? 'account_status' then 'account_status_changed'
    when v_changes ? 'kyc_status'     then 'kyc_status_changed'
    when v_changes ? 'role'           then 'role_changed'
    when v_changes ? 'email'          then 'email_changed'
    else 'updated'
  end;
  perform public.write_audit(v_entity, new.id, v_action, jsonb_build_object('changes', v_changes));
  return new;
end $$;

create trigger audit_users         after update          on public.users         for each row execute function public.audit_row_change('user');
create trigger audit_kyc_documents after insert or update on public.kyc_documents for each row execute function public.audit_row_change('kyc_document');
create trigger audit_trips         after insert or update on public.trips         for each row execute function public.audit_row_change('trip');
create trigger audit_items         after insert or update on public.items         for each row execute function public.audit_row_change('item');
create trigger audit_matches       after insert or update on public.matches       for each row execute function public.audit_row_change('match');
create trigger audit_payments      after insert or update on public.payments      for each row execute function public.audit_row_change('payment');
create trigger audit_disputes      after insert or update on public.disputes      for each row execute function public.audit_row_change('dispute');
create trigger audit_handovers     after insert           on public.handovers     for each row execute function public.audit_row_change('handover');
create trigger audit_hubs          after insert or update or delete on public.hubs for each row execute function public.audit_row_change('hub');

-- ── Auth ↔ public.users sync ────────────────────────────────────────
create or replace function public.handle_new_auth_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_meta  jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_role  public.user_role := case when v_meta ->> 'role' in ('traveler', 'sender')
                                   then (v_meta ->> 'role')::public.user_role else 'sender' end;
  v_lang  public.app_language := case when v_meta ->> 'preferred_language' = 'am' then 'am' else 'en' end;
  v_phone text := nullif(trim(coalesce(new.phone, v_meta ->> 'phone', '')), '');
begin
  -- Only keep a phone number that is not already registered, so sign-up never fails on it.
  if v_phone is not null and exists (select 1 from public.users where phone = v_phone) then
    v_phone := null;
  end if;

  insert into public.users (id, email, phone, full_name, role, country, preferred_language, email_verified, last_login_at)
  values (
    new.id,
    lower(new.email),
    v_phone,
    coalesce(nullif(trim(v_meta ->> 'full_name'), ''), split_part(new.email, '@', 1)),
    v_role,
    nullif(trim(v_meta ->> 'country'), ''),
    v_lang,
    new.email_confirmed_at is not null,
    new.last_sign_in_at
  );
  return new;
end $$;

create or replace function public.handle_auth_user_updated()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.users set
    email          = lower(new.email),
    email_verified = new.email_confirmed_at is not null,
    last_login_at  = new.last_sign_in_at
  where id = new.id
    and (email is distinct from lower(new.email)
      or email_verified is distinct from (new.email_confirmed_at is not null)
      or last_login_at is distinct from new.last_sign_in_at);
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_auth_user();
create trigger on_auth_user_updated after update on auth.users
  for each row execute function public.handle_auth_user_updated();

-- ── users: column guard ─────────────────────────────────────────────
create or replace function public.users_guard()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.account_status is distinct from old.account_status then
    new.status_changed_at := now();
    new.status_changed_by := coalesce(public.current_actor_id(), new.status_changed_by);
  end if;
  if new.kyc_status is distinct from old.kyc_status and new.kyc_status in ('approved', 'rejected') then
    new.kyc_reviewed_at := now();
    new.kyc_reviewed_by := coalesce(public.current_actor_id(), new.kyc_reviewed_by);
  end if;

  if public.is_privileged_session() then
    return new;
  end if;

  -- Email is owned by Supabase Auth and synced from auth.users.
  if new.email is distinct from old.email or new.id is distinct from old.id
     or new.email_verified is distinct from old.email_verified
     or new.last_login_at is distinct from old.last_login_at
     or new.created_at is distinct from old.created_at then
    raise exception 'These account fields cannot be edited directly' using errcode = '42501';
  end if;

  if public.is_admin() then
    return new;
  end if;

  -- A regular user editing their own profile.
  if new.role is distinct from old.role
     and not (old.role in ('traveler', 'sender') and new.role in ('traveler', 'sender')) then
    raise exception 'You cannot change to this role' using errcode = '42501';
  end if;
  if new.kyc_status is distinct from old.kyc_status
     or new.kyc_reviewed_by is distinct from old.kyc_reviewed_by
     or new.kyc_reviewed_at is distinct from old.kyc_reviewed_at
     or new.kyc_rejection_reason is distinct from old.kyc_rejection_reason
     or new.account_status is distinct from old.account_status
     or new.status_reason is distinct from old.status_reason
     or new.status_changed_by is distinct from old.status_changed_by
     or new.status_changed_at is distinct from old.status_changed_at
     or new.force_password_reset is distinct from old.force_password_reset then
    raise exception 'Only an administrator can change verification or account status' using errcode = '42501';
  end if;
  return new;
end $$;

create trigger users_guard before update on public.users
  for each row execute function public.users_guard();

-- ── kyc_documents ───────────────────────────────────────────────────
create or replace function public.kyc_documents_before_insert()
returns trigger language plpgsql set search_path = public as $$
begin
  if not public.is_privileged_session() then
    new.user_id     := auth.uid();
    new.uploaded_at := now();
    new.reviewed_at := null;
    new.deleted_at  := null;
  end if;
  new.document_number := trim(new.document_number);
  if new.document_type = 'fayda' then
    new.document_number := regexp_replace(new.document_number, '[\s-]', '', 'g');
    new.expiry_date := null;
  end if;
  -- KYC files are deleted 30 days after upload, always.
  new.delete_after := (new.uploaded_at at time zone 'utc')::date + 30;
  return new;
end $$;

create or replace function public.kyc_documents_after_insert()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.users
     set kyc_status = 'pending', kyc_rejection_reason = null
   where id = new.user_id and kyc_status <> 'pending';
  return new;
end $$;

create trigger kyc_documents_before_insert before insert on public.kyc_documents
  for each row execute function public.kyc_documents_before_insert();
create trigger kyc_documents_after_insert after insert on public.kyc_documents
  for each row execute function public.kyc_documents_after_insert();

-- ── trips ───────────────────────────────────────────────────────────
create or replace function public.trips_guard()
returns trigger language plpgsql set search_path = public as $$
declare
  v_user public.users;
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
  if new.status is distinct from old.status then
    if new.status <> 'cancelled' then
      raise exception 'You can only cancel a trip' using errcode = '42501';
    end if;
    if exists (select 1 from public.matches m where m.trip_id = old.id
               and m.status in ('paid_escrow', 'handed_to_traveler', 'in_transit', 'disputed')) then
      raise exception 'This trip has paid bookings and cannot be cancelled. Contact support.' using errcode = 'P0001';
    end if;
  end if;
  return new;
end $$;

create trigger trips_guard before insert or update on public.trips
  for each row execute function public.trips_guard();

-- ── items ───────────────────────────────────────────────────────────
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
  if old.status <> 'open' and (new.weight_kg is distinct from old.weight_kg
                               or new.destination_city is distinct from old.destination_city) then
    raise exception 'A matched item cannot change weight or destination' using errcode = 'P0001';
  end if;
  if new.status is distinct from old.status and not (old.status = 'open' and new.status = 'cancelled') then
    raise exception 'You can only cancel an open item' using errcode = '42501';
  end if;
  return new;
end $$;

create trigger items_guard before insert or update on public.items
  for each row execute function public.items_guard();

-- ── matches: guard + side effects ───────────────────────────────────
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

  if not public.is_privileged_session() and not public.is_admin() then
    if new.trip_id is distinct from old.trip_id or new.item_id is distinct from old.item_id
       or new.traveler_id is distinct from old.traveler_id or new.sender_id is distinct from old.sender_id
       or new.agreed_weight_kg is distinct from old.agreed_weight_kg or new.agreed_price is distinct from old.agreed_price
       or new.currency is distinct from old.currency or new.contact_revealed_at is distinct from old.contact_revealed_at
       or new.created_at is distinct from old.created_at then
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
         (old.status = 'pending_payment' and new.status = 'cancelled')
      or (old.status = 'handed_to_traveler' and new.status = 'in_transit' and v_uid = old.traveler_id)
    ) then
      raise exception 'This status change is not allowed' using errcode = '42501';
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

create or replace function public.matches_after_update()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status is not distinct from old.status then
    return new;
  end if;

  -- Keep the item status in step with the match.
  update public.items set status = case new.status
      when 'pending_payment'    then 'matched'
      when 'paid_escrow'        then 'matched'
      when 'handed_to_traveler' then 'in_transit'
      when 'in_transit'         then 'in_transit'
      when 'delivered'          then 'delivered'
      when 'disputed'           then 'disputed'
      else 'open'                                -- cancelled / refunded: sender can re-match
    end::public.item_status
  where id = new.item_id;

  -- Give the reserved capacity back when a match falls through.
  if new.status in ('cancelled', 'refunded') and old.status not in ('cancelled', 'refunded') then
    update public.trips t
       set remaining_kg = least(t.available_kg, t.remaining_kg + new.agreed_weight_kg),
           status = case when t.status = 'matched' then 'open'::public.trip_status else t.status end
     where t.id = new.trip_id;
    update public.payments set status = 'failed'
     where match_id = new.id and status = 'pending';
  end if;
  return new;
end $$;

create trigger matches_guard before insert or update on public.matches
  for each row execute function public.matches_guard();
create trigger matches_after_update after update on public.matches
  for each row execute function public.matches_after_update();

-- RPC: create a match. Called by the sender (booking a trip) or the traveller (accepting an item).
create or replace function public.create_match(p_trip_id uuid, p_item_id uuid, p_weight_kg numeric default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid      uuid := auth.uid();
  v_trip     public.trips;
  v_item     public.items;
  v_traveler public.users;
  v_sender   public.users;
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
  if v_weight <= 0 or v_weight > v_trip.remaining_kg then
    raise exception 'Requested weight (% kg) exceeds the space left (% kg)', v_weight, v_trip.remaining_kg using errcode = 'P0001';
  end if;
  v_price := round(v_weight * v_trip.price_per_kg, 2);

  insert into public.matches (trip_id, item_id, traveler_id, sender_id, agreed_weight_kg, agreed_price, currency, status)
  values (v_trip.id, v_item.id, v_trip.traveler_id, v_item.sender_id, v_weight, v_price, v_trip.currency, 'pending_payment')
  returning id into v_match_id;

  insert into public.match_codes (match_id, drop_off_code, collection_code)
  values (v_match_id, public.random_code6(), public.random_code6());

  insert into public.payments (match_id, payer_id, payee_id, amount, currency, status, platform_fee)
  values (v_match_id, v_item.sender_id, v_trip.traveler_id, v_price, v_trip.currency, 'pending',
          round(v_price * public.platform_fee_percent() / 100, 2));

  update public.trips
     set remaining_kg = remaining_kg - v_weight,
         status = case when remaining_kg - v_weight <= 0 then 'matched'::public.trip_status else status end
   where id = v_trip.id;
  update public.items set status = 'matched' where id = v_item.id;

  return v_match_id;
end $$;

-- RPC: sender reads the secret handover codes for their own match.
create or replace function public.get_match_codes(p_match_id uuid)
returns table (drop_off_code text, collection_code text)
language sql stable security definer set search_path = public as $$
  select c.drop_off_code, c.collection_code
  from public.match_codes c
  join public.matches m on m.id = c.match_id
  where c.match_id = p_match_id
    and m.status not in ('pending_payment', 'cancelled', 'refunded')
    and (m.sender_id = auth.uid() or public.is_admin())
    and public.is_active_user();
$$;

-- ── Handovers ───────────────────────────────────────────────────────
-- Records a handover after checking the 6-digit code from the sender.
--   drop_off:   traveller (or origin hub staff) enters the sender's drop-off code.
--   collection: traveller (or destination hub staff) enters the recipient's collection code.
-- Returns {ok, error?, handover_id?}. Wrong codes are logged; 5 failures in an hour lock the match.
create or replace function public.confirm_handover(
  p_match_id uuid, p_type public.handover_type, p_code text,
  p_hub_id uuid default null, p_signature_data text default null,
  p_photo_url text default null, p_notes text default null
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid      uuid := auth.uid();
  v_match    public.matches;
  v_codes    public.match_codes;
  v_hub      public.hubs;
  v_failures int;
  v_id       uuid;
begin
  if v_uid is null or not public.is_active_user() then
    raise exception 'Please sign in with an active account' using errcode = '42501';
  end if;
  select * into v_match from public.matches where id = p_match_id for update;
  if v_match.id is null then
    raise exception 'Match not found' using errcode = 'P0002';
  end if;

  if p_hub_id is not null then
    select * into v_hub from public.hubs where id = p_hub_id;
    if v_hub.id is null or v_hub.status <> 'active' then
      raise exception 'Hub not found or inactive' using errcode = 'P0001';
    end if;
    if not (v_uid = any (v_hub.staff_user_ids) or public.is_admin()) then
      raise exception 'You are not staff at this hub' using errcode = '42501';
    end if;
  elsif not (v_uid = v_match.traveler_id or public.is_admin()) then
    raise exception 'Only the traveller or hub staff can confirm a handover' using errcode = '42501';
  end if;

  if p_type = 'drop_off' and v_match.status <> 'paid_escrow' then
    raise exception 'Drop-off needs payment held in escrow first' using errcode = 'P0001';
  end if;
  if p_type = 'collection' and v_match.status not in ('handed_to_traveler', 'in_transit') then
    raise exception 'Collection needs the item to be with the traveller first' using errcode = 'P0001';
  end if;

  select count(*) into v_failures from public.audit_log
   where entity_type = 'match' and entity_id = p_match_id
     and action = 'handover_code_failed' and created_at > now() - interval '1 hour';
  if v_failures >= 5 then
    return jsonb_build_object('ok', false, 'error', 'too_many_attempts');
  end if;

  select * into v_codes from public.match_codes where match_id = p_match_id;
  if coalesce(trim(p_code), '') <> (case when p_type = 'drop_off' then v_codes.drop_off_code else v_codes.collection_code end) then
    perform public.write_audit('match', p_match_id, 'handover_code_failed', jsonb_build_object('type', p_type));
    return jsonb_build_object('ok', false, 'error', 'invalid_code');
  end if;

  insert into public.handovers (match_id, handover_type, hub_id, confirmed_by_user_id, counterparty_user_id,
                                signature_data, photo_url, notes)
  values (p_match_id, p_type, p_hub_id, v_uid,
          case when p_type = 'drop_off' and p_hub_id is null then v_match.sender_id
               when p_type = 'collection' then v_match.sender_id else null end,
          p_signature_data, p_photo_url, p_notes)
  returning id into v_id;

  update public.matches
     set status = case when p_type = 'drop_off' then 'handed_to_traveler' else 'delivered' end::public.match_status
   where id = p_match_id;

  return jsonb_build_object('ok', true, 'handover_id', v_id);
end $$;

-- ── Payments: escrow guard ──────────────────────────────────────────
create or replace function public.payments_guard()
returns trigger language plpgsql set search_path = public as $$
declare
  v_collected_at timestamptz;
begin
  if tg_op = 'INSERT' then
    if not public.is_privileged_session() then
      raise exception 'Payments are created by the platform' using errcode = '42501';
    end if;
    return new;
  end if;

  -- Clients (the payer) may only choose a method while the payment is pending.
  if not public.is_privileged_session() and not public.is_admin() then
    if auth.uid() <> old.payer_id or old.status <> 'pending'
       or (to_jsonb(new) - 'method' - 'updated_at') is distinct from (to_jsonb(old) - 'method' - 'updated_at') then
      raise exception 'Payments cannot be edited directly' using errcode = '42501';
    end if;
    return new;
  end if;

  if new.status is not distinct from old.status then
    return new;
  end if;

  -- Invariants below apply to everyone, including the service role.
  if new.status = 'held_in_escrow' then
    if old.status <> 'pending' then
      raise exception 'Only a pending payment can move into escrow' using errcode = 'P0001';
    end if;
    new.held_at := coalesce(new.held_at, now());

  elsif new.status = 'released' then
    if old.status <> 'held_in_escrow' then
      raise exception 'Only escrowed funds can be released' using errcode = 'P0001';
    end if;
    select h.handover_at into v_collected_at from public.handovers h
     where h.match_id = new.match_id and h.handover_type = 'collection';
    if v_collected_at is null then
      raise exception 'Escrow release requires a collection handover' using errcode = 'P0001';
    end if;
    if v_collected_at > now() - interval '72 hours' then
      raise exception 'Escrow can be released after the 72-hour dispute window (from %)', v_collected_at + interval '72 hours' using errcode = 'P0001';
    end if;
    if exists (select 1 from public.disputes d where d.match_id = new.match_id and d.status in ('open', 'under_review')) then
      raise exception 'Escrow cannot be released while a dispute is open' using errcode = 'P0001';
    end if;
    new.released_at := now();

  elsif new.status = 'refunded' then
    if old.status not in ('held_in_escrow', 'pending') then
      raise exception 'This payment cannot be refunded' using errcode = 'P0001';
    end if;

  elsif new.status = 'failed' then
    if old.status <> 'pending' then
      raise exception 'Only a pending payment can fail' using errcode = 'P0001';
    end if;

  elsif new.status = 'pending' then
    raise exception 'A payment cannot go back to pending' using errcode = 'P0001';
  end if;
  return new;
end $$;

create or replace function public.payments_after_update()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status is not distinct from old.status then
    return new;
  end if;
  if new.status = 'held_in_escrow' then
    update public.matches set status = 'paid_escrow' where id = new.match_id and status = 'pending_payment';
  elsif new.status = 'refunded' then
    update public.matches set status = 'refunded' where id = new.match_id and status not in ('refunded', 'cancelled');
  end if;
  return new;
end $$;

create trigger payments_guard before insert or update on public.payments
  for each row execute function public.payments_guard();
create trigger payments_after_update after update on public.payments
  for each row execute function public.payments_after_update();

-- Admin RPCs used by ManualPaymentProvider (called with the admin's own session).
create or replace function public.admin_mark_payment_held(
  p_payment_id uuid, p_method public.payment_method, p_external_reference text default null
) returns public.payments language plpgsql security definer set search_path = public as $$
declare v_row public.payments;
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  update public.payments
     set status = 'held_in_escrow', method = p_method,
         external_reference = coalesce(nullif(trim(p_external_reference), ''), external_reference)
   where id = p_payment_id
  returning * into v_row;
  if v_row.id is null then raise exception 'Payment not found' using errcode = 'P0002'; end if;
  return v_row;
end $$;

create or replace function public.admin_release_payment(p_payment_id uuid)
returns public.payments language plpgsql security definer set search_path = public as $$
declare v_row public.payments;
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  update public.payments set status = 'released' where id = p_payment_id returning * into v_row;
  if v_row.id is null then raise exception 'Payment not found' using errcode = 'P0002'; end if;
  return v_row;
end $$;

create or replace function public.admin_refund_payment(p_payment_id uuid, p_reason text)
returns public.payments language plpgsql security definer set search_path = public as $$
declare v_row public.payments;
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  if coalesce(trim(p_reason), '') = '' then raise exception 'A reason is required' using errcode = '22023'; end if;
  update public.payments set status = 'refunded' where id = p_payment_id returning * into v_row;
  if v_row.id is null then raise exception 'Payment not found' using errcode = 'P0002'; end if;
  perform public.write_audit('payment', p_payment_id, 'refund_reason', jsonb_build_object('reason', p_reason));
  return v_row;
end $$;

-- ── Disputes ────────────────────────────────────────────────────────
create or replace function public.open_dispute(p_match_id uuid, p_reason text, p_evidence_urls text[] default '{}')
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid   uuid := auth.uid();
  v_match public.matches;
  v_collected_at timestamptz;
  v_id    uuid;
begin
  if v_uid is null or not public.is_active_user() then
    raise exception 'Please sign in with an active account' using errcode = '42501';
  end if;
  select * into v_match from public.matches where id = p_match_id for update;
  if v_match.id is null or v_uid not in (v_match.sender_id, v_match.traveler_id) then
    raise exception 'Match not found' using errcode = 'P0002';
  end if;
  if exists (select 1 from public.disputes where match_id = p_match_id and status in ('open', 'under_review')) then
    raise exception 'A dispute is already open for this delivery' using errcode = 'P0001';
  end if;
  if v_match.status = 'delivered' then
    select handover_at into v_collected_at from public.handovers
     where match_id = p_match_id and handover_type = 'collection';
    if v_collected_at < now() - interval '72 hours' then
      raise exception 'The 72-hour dispute window has closed' using errcode = 'P0001';
    end if;
  elsif v_match.status not in ('paid_escrow', 'handed_to_traveler', 'in_transit') then
    raise exception 'A dispute cannot be opened at this stage' using errcode = 'P0001';
  end if;

  insert into public.disputes (match_id, raised_by_user_id, reason, evidence_urls)
  values (p_match_id, v_uid, trim(p_reason), coalesce(p_evidence_urls, '{}'))
  returning id into v_id;
  update public.matches set status = 'disputed' where id = p_match_id;
  return v_id;
end $$;

create or replace function public.resolve_dispute(p_dispute_id uuid, p_outcome public.dispute_status, p_notes text)
returns public.disputes language plpgsql security definer set search_path = public as $$
declare
  v_dispute public.disputes;
  v_next    public.match_status;
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  if p_outcome not in ('under_review', 'resolved_traveler', 'resolved_sender', 'resolved_split', 'closed') then
    raise exception 'Invalid outcome' using errcode = '22023';
  end if;
  select * into v_dispute from public.disputes where id = p_dispute_id for update;
  if v_dispute.id is null then raise exception 'Dispute not found' using errcode = 'P0002'; end if;
  if v_dispute.status not in ('open', 'under_review') then
    raise exception 'This dispute is already resolved' using errcode = 'P0001';
  end if;

  update public.disputes
     set status = p_outcome,
         resolution_notes = coalesce(nullif(trim(p_notes), ''), resolution_notes),
         resolved_by = case when p_outcome = 'under_review' then null else auth.uid() end,
         resolved_at = case when p_outcome = 'under_review' then null else now() end
   where id = p_dispute_id
  returning * into v_dispute;

  if p_outcome = 'under_review' then
    return v_dispute;
  end if;

  if p_outcome = 'resolved_sender' then
    -- Sender wins: refund (payment trigger moves the match to 'refunded').
    update public.payments set status = 'refunded'
     where match_id = v_dispute.match_id and status in ('held_in_escrow', 'pending');
  else
    -- Otherwise return the match to where the handovers say it is; release follows the normal escrow rule.
    select case
      when exists (select 1 from public.handovers where match_id = v_dispute.match_id and handover_type = 'collection') then 'delivered'
      when exists (select 1 from public.handovers where match_id = v_dispute.match_id and handover_type = 'drop_off') then 'in_transit'
      else 'paid_escrow' end::public.match_status
    into v_next;
    update public.matches set status = v_next where id = v_dispute.match_id and status = 'disputed';
  end if;
  return v_dispute;
end $$;

-- ── Messages: contact masking ───────────────────────────────────────
-- Masks emails and phone-like numbers (9+ digits, which skips dates and prices).
create or replace function public.mask_contact_info(p_body text, out masked_body text, out has_contact boolean)
language plpgsql immutable set search_path = public as $$
declare
  v_hit text;
  v_email_re constant text := '[a-z0-9._%+-]+\s*(@|\(at\)|\[at\])\s*[a-z0-9.-]+\s*(\.|\(dot\)|\[dot\])\s*[a-z]{2,}';
begin
  masked_body := p_body;
  has_contact := false;
  if masked_body ~* v_email_re then
    masked_body := regexp_replace(masked_body, v_email_re, '[email hidden]', 'gi');
    has_contact := true;
  end if;
  for v_hit in select (regexp_matches(masked_body, '\+?[0-9][0-9 ().\-]{6,}[0-9]', 'g'))[1] loop
    if length(regexp_replace(v_hit, '[^0-9]', '', 'g')) >= 9 then
      masked_body := replace(masked_body, v_hit, '[phone hidden]');
      has_contact := true;
    end if;
  end loop;
end $$;

create or replace function public.messages_guard()
returns trigger language plpgsql set search_path = public as $$
declare
  v_match public.matches;
  v_mask  record;
begin
  if tg_op = 'INSERT' then
    if not public.is_privileged_session() then
      new.sender_id := auth.uid();
      new.sent_at   := now();
      new.read_at   := null;
    end if;
    select * into v_match from public.matches where id = new.match_id;
    if v_match.id is null or new.sender_id not in (v_match.sender_id, v_match.traveler_id) then
      raise exception 'You are not part of this conversation' using errcode = '42501';
    end if;
    if v_match.status in ('cancelled', 'refunded') then
      raise exception 'This conversation is closed' using errcode = 'P0001';
    end if;
    new.contains_contact_info := false;
    if v_match.contact_revealed_at is null then
      select * into v_mask from public.mask_contact_info(new.body);
      new.body := v_mask.masked_body;
      new.contains_contact_info := v_mask.has_contact;
    end if;
    return new;
  end if;

  -- UPDATE: the recipient may only mark a message as read.
  if not public.is_privileged_session() and not public.is_admin() then
    if (to_jsonb(new) - 'read_at') is distinct from (to_jsonb(old) - 'read_at') or auth.uid() = old.sender_id then
      raise exception 'Messages cannot be edited' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;

create trigger messages_guard before insert or update on public.messages
  for each row execute function public.messages_guard();

-- ── Reviews ─────────────────────────────────────────────────────────
create or replace function public.reviews_guard()
returns trigger language plpgsql set search_path = public as $$
declare v_match public.matches;
begin
  select * into v_match from public.matches where id = new.match_id;
  if v_match.id is null or v_match.status <> 'delivered' then
    raise exception 'You can review once the delivery is complete' using errcode = 'P0001';
  end if;
  if not public.is_privileged_session() then
    new.reviewer_id := auth.uid();
  end if;
  if new.reviewer_id = v_match.sender_id then
    new.reviewee_id := v_match.traveler_id;
  elsif new.reviewer_id = v_match.traveler_id then
    new.reviewee_id := v_match.sender_id;
  else
    raise exception 'Only the sender or traveller can leave a review' using errcode = '42501';
  end if;
  new.created_at := now();
  return new;
end $$;

create trigger reviews_guard before insert on public.reviews
  for each row execute function public.reviews_guard();

-- ── Admin: KYC review & account status ──────────────────────────────
create or replace function public.admin_review_kyc(p_user_id uuid, p_decision public.kyc_status, p_reason text default null)
returns public.users language plpgsql security definer set search_path = public as $$
declare v_row public.users;
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  if p_decision not in ('approved', 'rejected') then raise exception 'Decision must be approved or rejected' using errcode = '22023'; end if;
  if p_decision = 'rejected' and coalesce(trim(p_reason), '') = '' then
    raise exception 'A rejection reason is required' using errcode = '22023';
  end if;
  update public.users
     set kyc_status = p_decision,
         kyc_rejection_reason = case when p_decision = 'rejected' then trim(p_reason) else null end
   where id = p_user_id
  returning * into v_row;
  if v_row.id is null then raise exception 'User not found' using errcode = 'P0002'; end if;
  update public.kyc_documents set reviewed_at = now()
   where user_id = p_user_id and reviewed_at is null and deleted_at is null;
  return v_row;
end $$;

create or replace function public.admin_set_account_status(p_user_id uuid, p_status public.account_status, p_reason text)
returns public.users language plpgsql security definer set search_path = public as $$
declare v_row public.users;
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  if coalesce(trim(p_reason), '') = '' then raise exception 'A reason is required' using errcode = '22023'; end if;
  if p_user_id = auth.uid() then raise exception 'You cannot change your own account status' using errcode = 'P0001'; end if;
  update public.users set account_status = p_status, status_reason = trim(p_reason)
   where id = p_user_id
  returning * into v_row;
  if v_row.id is null then raise exception 'User not found' using errcode = 'P0002'; end if;
  return v_row;
end $$;

-- Service-role helper: lets server code credit an admin in the audit log
-- for operations done through the Auth admin API (e.g. email change).
create or replace function public.log_admin_action(
  p_actor_id uuid, p_entity public.audit_entity_type, p_entity_id uuid, p_action text, p_metadata jsonb default '{}'::jsonb
) returns void language plpgsql security definer set search_path = public as $$
begin
  insert into public.audit_log (entity_type, entity_id, action, performed_by, metadata)
  values (p_entity, p_entity_id, p_action, p_actor_id, coalesce(p_metadata, '{}'::jsonb));
end $$;

-- ── Public traveller profiles (no contact details) ──────────────────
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
  u.created_at as member_since
from public.users u
left join (
  select reviewee_id, round(avg(rating)::numeric, 1) as avg_rating, count(*)::int as review_count
  from public.reviews group by reviewee_id
) r on r.reviewee_id = u.id
where u.account_status = 'active';

-- Contact details for a match, only once revealed.
create or replace function public.get_match_contacts(p_match_id uuid)
returns table (user_id uuid, full_name text, email text, phone text)
language sql stable security definer set search_path = public as $$
  select u.id, u.full_name, u.email, u.phone
  from public.matches m
  join public.users u on u.id in (m.sender_id, m.traveler_id)
  where m.id = p_match_id
    and m.contact_revealed_at is not null
    and (auth.uid() in (m.sender_id, m.traveler_id) or public.is_admin())
    and public.is_active_user();
$$;
