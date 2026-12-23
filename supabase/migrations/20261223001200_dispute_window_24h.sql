-- Shorter protection window: escrow is released 24 hours after the
-- collection handover if no dispute is open, and a dispute must be opened
-- within 24 hours of collection (was 72 hours). Same functions as before;
-- only the interval changes.

CREATE OR REPLACE FUNCTION public.payments_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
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
    if v_collected_at > now() - interval '24 hours' then
      raise exception 'Escrow can be released after the 24-hour dispute window (from %)', v_collected_at + interval '24 hours' using errcode = 'P0001';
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
end $function$
;

CREATE OR REPLACE FUNCTION public.open_dispute(p_match_id uuid, p_reason text, p_evidence_urls text[] DEFAULT '{}'::text[])
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
    if v_collected_at < now() - interval '24 hours' then
      raise exception 'The 24-hour dispute window has closed' using errcode = 'P0001';
    end if;
  elsif v_match.status not in ('paid_escrow', 'handed_to_traveler', 'in_transit') then
    raise exception 'A dispute cannot be opened at this stage' using errcode = 'P0001';
  end if;

  insert into public.disputes (match_id, raised_by_user_id, reason, evidence_urls)
  values (p_match_id, v_uid, trim(p_reason), coalesce(p_evidence_urls, '{}'))
  returning id into v_id;
  update public.matches set status = 'disputed' where id = p_match_id;
  return v_id;
end $function$
;
