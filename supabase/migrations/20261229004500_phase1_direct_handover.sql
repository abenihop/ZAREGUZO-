-- Phase 1 operating model.
--  * Contact details are shown to both people as soon as the payment is held
--    in escrow (no separate "share" step), so they can arrange a direct
--    handover at the origin.
--  * Drop-off is direct between sender and traveller: the traveller records
--    it with the sender's code; admins and hub staff can also record it with
--    no hub. UK/US partner drop-off points are paused (hubs set inactive).
--  * Collection happens at the Zareguzo hub in the destination city
--    (Addis Ababa): hub staff or admins record it. Where the destination has
--    no active hub (e.g. UK rail feeder routes), the traveller still does.
--  * A traveller who refuses the parcel after checking it asks to cancel
--    with the reason 'parcel_refused'; the request and reason are audited
--    and an admin decides the refund.

-- 1. Reveal contacts when the booking is paid.
create or replace function public.matches_reveal_contacts_on_paid()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.status = 'paid_escrow' and old.status = 'pending_payment' and new.contact_revealed_at is null then
    new.contact_revealed_at := now();
  end if;
  return new;
end $$;
-- Named to run after matches_guard (triggers fire in name order).
drop trigger if exists matches_reveal_contacts_on_paid on public.matches;
create trigger matches_reveal_contacts_on_paid before update of status on public.matches
  for each row execute function public.matches_reveal_contacts_on_paid();
revoke all on function public.matches_reveal_contacts_on_paid() from public, anon, authenticated;

update public.matches set contact_revealed_at = now()
 where contact_revealed_at is null and status in ('paid_escrow', 'handed_to_traveler', 'in_transit', 'delivered', 'disputed');

-- 2. Handovers.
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
  v_dest     text;
  v_dest_hub boolean;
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
  end if;

  if p_type = 'drop_off' then
    -- Direct handover at the origin: the traveller, an admin, or hub staff.
    if p_hub_id is null and not (v_uid = v_match.traveler_id or public.is_admin() or public.current_app_role() = 'hub_staff') then
      raise exception 'Only the traveller or Zareguzo staff can confirm a drop-off' using errcode = '42501';
    end if;
    if v_match.status <> 'paid_escrow' then
      raise exception 'Drop-off needs payment held in escrow first' using errcode = 'P0001';
    end if;
  else
    -- Collection at the destination hub; the traveller only where there is no hub.
    select t.destination_city into v_dest from public.trips t where t.id = v_match.trip_id;
    select exists (select 1 from public.hubs h where h.status = 'active' and lower(h.city) = lower(v_dest)) into v_dest_hub;
    if p_hub_id is null and not (public.is_admin() or (v_uid = v_match.traveler_id and not v_dest_hub)) then
      raise exception 'Collection is recorded by Zareguzo hub staff in %', v_dest using errcode = '42501';
    end if;
    if v_match.status not in ('handed_to_traveler', 'in_transit') then
      raise exception 'Collection needs the item to be with the traveller first' using errcode = 'P0001';
    end if;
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
          case when p_type = 'drop_off' then v_match.sender_id else null end,
          p_signature_data, p_photo_url, p_notes)
  returning id into v_id;

  update public.matches
     set status = case when p_type = 'drop_off' then 'handed_to_traveler' else 'delivered' end::public.match_status
   where id = p_match_id;

  return jsonb_build_object('ok', true, 'handover_id', v_id);
end $$;

-- 3. Traveller refuses the parcel after checking it.
alter table public.cancellation_requests drop constraint if exists cancellation_requests_reason_check;
alter table public.cancellation_requests add constraint cancellation_requests_reason_check
  check (reason in ('plans_changed', 'flight_changed', 'item_not_ready', 'other_person', 'other', 'parcel_refused'));

create or replace function public.request_cancellation(p_match uuid, p_reason text, p_details text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_match public.matches;
  v_id uuid;
begin
  if v_uid is null or not public.is_active_user() then
    raise exception 'Please sign in with an active account' using errcode = '42501';
  end if;
  select * into v_match from public.matches where id = p_match for update;
  if v_match.id is null or v_uid not in (v_match.sender_id, v_match.traveler_id) then
    raise exception 'Booking not found' using errcode = 'P0002';
  end if;
  if v_match.status <> 'paid_escrow' then
    raise exception 'not_cancellable' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.cancellation_requests where match_id = p_match and status = 'pending') then
    raise exception 'already_requested' using errcode = 'P0001';
  end if;
  if (select count(*) from public.cancellation_requests where match_id = p_match) >= 3 then
    raise exception 'too_many' using errcode = 'P0001';
  end if;
  if p_reason not in ('plans_changed', 'flight_changed', 'item_not_ready', 'other_person', 'other', 'parcel_refused') then
    raise exception 'Invalid reason' using errcode = '22023';
  end if;
  -- Only the traveller can refuse a parcel after checking it, and must say why.
  if p_reason = 'parcel_refused' and v_uid <> v_match.traveler_id then
    raise exception 'Only the traveller can refuse the parcel' using errcode = '42501';
  end if;
  if p_reason in ('other', 'parcel_refused') and char_length(btrim(coalesce(p_details, ''))) < 5 then
    raise exception 'details_required' using errcode = '22023';
  end if;
  insert into public.cancellation_requests (match_id, requested_by, reason, details)
  values (p_match, v_uid, p_reason, nullif(btrim(coalesce(p_details, '')), ''))
  returning id into v_id;
  perform public.write_audit('match', p_match, 'cancellation_requested', jsonb_build_object('request', v_id, 'reason', p_reason));
  return v_id;
end $$;

-- 4. Pause UK/US partner drop-off points; keep the Addis Ababa collection hub.
with paused as (
  update public.hubs set status = 'inactive'
   where status = 'active' and lower(city) <> 'addis ababa'
  returning id
)
insert into public.audit_log (entity_type, entity_id, action, performed_by, metadata)
select 'hub', id, 'paused_phase1', null, jsonb_build_object('reason', 'Phase 1: direct handover at origin; collection at the Addis Ababa hub')
from paused;
