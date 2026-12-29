-- Chat system messages: small grey "Booking created." / "Payment received
-- into escrow." lines in the booking chat, written by the database when a
-- booking, payment or dispute changes. They have no author (sender_id null),
-- can't be written, edited or deleted by members, never send chat emails and
-- never contain contact details (only first names and cities).

alter table public.messages alter column sender_id drop not null;
alter table public.messages add column if not exists system_event text;
alter table public.messages add column if not exists system_data jsonb;
alter table public.messages add column if not exists system_key text;
alter table public.messages drop constraint if exists messages_author_or_system;
alter table public.messages add constraint messages_author_or_system
  check ((sender_id is null) = (system_event is not null));
create unique index if not exists messages_system_once on public.messages (match_id, system_key) where system_key is not null;

create or replace function public.messages_guard()
returns trigger language plpgsql set search_path = public as $$
declare
  v_match public.matches;
  v_mask  record;
begin
  if tg_op = 'INSERT' then
    -- System lines come only from the database itself.
    if new.system_event is not null or new.sender_id is null then
      if not public.is_privileged_session() then
        raise exception 'You are not part of this conversation' using errcode = '42501';
      end if;
      new.contains_contact_info := false;
      return new;
    end if;
    if not public.is_privileged_session() then
      new.sender_id := auth.uid();
      new.sent_at   := now();
      new.read_at   := null;
      new.system_data := null;
      new.system_key := null;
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

  -- UPDATE: the recipient may only mark a message as read; system lines never change.
  if not public.is_privileged_session() and not public.is_admin() then
    if old.sender_id is null or (to_jsonb(new) - 'read_at') is distinct from (to_jsonb(old) - 'read_at') or auth.uid() = old.sender_id then
      raise exception 'Messages cannot be edited' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;

create or replace function public.chat_system(p_match uuid, p_event text, p_body text, p_data jsonb default '{}'::jsonb, p_key text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into public.messages (match_id, sender_id, body, system_event, system_data, system_key)
  values (p_match, null, p_body, p_event, coalesce(p_data, '{}'::jsonb), coalesce(p_key, p_event))
  on conflict (match_id, system_key) where system_key is not null do nothing;
exception when others then
  -- A chat line must never block the booking change itself.
  raise warning 'chat_system % for %: %', p_event, p_match, sqlerrm;
end $$;
revoke all on function public.chat_system(uuid, text, text, jsonb, text) from public, anon, authenticated;

create or replace function public.first_name_of(p_user uuid)
returns text language sql stable security definer set search_path = public as $$
  select nullif(split_part(btrim(full_name), ' ', 1), '') from public.users where id = p_user;
$$;
revoke all on function public.first_name_of(uuid) from public, anon, authenticated;

create or replace function public.matches_chat_system()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_traveller text := coalesce(public.first_name_of(new.traveler_id), 'Your traveller');
  v_city text;
  v_rcpt text;
begin
  if tg_op = 'INSERT' then
    perform public.chat_system(new.id, 'booking_created', 'Booking created.');
    return null;
  end if;
  if new.status is not distinct from old.status then
    return null;
  end if;
  case new.status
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
      perform public.chat_system(new.id, 'cancelled', 'Booking cancelled.', '{}'::jsonb, 'cancelled');
    else
      null;
  end case;
  return null;
end $$;
revoke all on function public.matches_chat_system() from public, anon, authenticated;
drop trigger if exists matches_chat_system on public.matches;
create trigger matches_chat_system after insert or update of status on public.matches
  for each row execute function public.matches_chat_system();

create or replace function public.payments_chat_system()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_name text;
begin
  if new.status = 'released' and old.status is distinct from 'released' then
    select coalesce(public.first_name_of(traveler_id), 'the traveller') into v_name from public.matches where id = new.match_id;
    perform public.chat_system(new.match_id, 'payment_released', 'Payment released to ' || v_name || '.', jsonb_build_object('name', v_name));
  end if;
  return null;
end $$;
revoke all on function public.payments_chat_system() from public, anon, authenticated;
drop trigger if exists payments_chat_system on public.payments;
create trigger payments_chat_system after update of status on public.payments
  for each row execute function public.payments_chat_system();

create or replace function public.disputes_chat_system()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    perform public.chat_system(new.match_id, 'dispute_opened', 'Dispute opened. Our team will review.', '{}'::jsonb, 'dispute_opened:' || new.id);
  elsif new.status in ('resolved_traveler', 'resolved_sender', 'resolved_split', 'closed') and old.status is distinct from new.status then
    perform public.chat_system(new.match_id, 'dispute_resolved', 'Dispute resolved.', jsonb_build_object('outcome', new.status), 'dispute_resolved:' || new.id);
  end if;
  return null;
end $$;
revoke all on function public.disputes_chat_system() from public, anon, authenticated;
drop trigger if exists disputes_chat_system on public.disputes;
create trigger disputes_chat_system after insert or update of status on public.disputes
  for each row execute function public.disputes_chat_system();

-- Chat emails are for words a person typed: skip system lines.
create or replace function public.claim_unread_chat_emails(p_minutes integer default 15, p_throttle_minutes integer default 60)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v jsonb;
begin
  with unread as (
    select m.id, m.match_id, m.sender_id as author_id,
           case when m.sender_id = mt.sender_id then mt.traveler_id else mt.sender_id end as recipient_id
      from public.messages m
      join public.matches mt on mt.id = m.match_id
     where m.read_at is null
       and m.notified_at is null
       and m.sender_id is not null
       and m.sent_at < now() - make_interval(mins => p_minutes)
       and m.sent_at > now() - interval '3 days'
       and mt.status not in ('cancelled', 'refunded')
  ), groups as (
    select u.match_id, u.recipient_id, (array_agg(u.author_id))[1] as author_id, count(*)::int as n, array_agg(u.id) as ids
      from unread u
      join public.users r on r.id = u.recipient_id and r.account_status = 'active'
      left join public.chat_email_log l on l.match_id = u.match_id and l.recipient_id = u.recipient_id
     where l.last_sent_at is null or l.last_sent_at < now() - make_interval(mins => p_throttle_minutes)
     group by u.match_id, u.recipient_id
  ), upd as (
    update public.messages set notified_at = now()
     where id in (select unnest(ids) from groups)
    returning 1
  ), logged as (
    insert into public.chat_email_log (match_id, recipient_id, last_sent_at)
    select match_id, recipient_id, now() from groups
    on conflict (match_id, recipient_id) do update set last_sent_at = excluded.last_sent_at
    returning 1
  )
  select coalesce(jsonb_agg(jsonb_build_object('match_id', match_id, 'recipient_id', recipient_id, 'author_id', author_id, 'count', n)), '[]'::jsonb)
    into v
    from groups;
  return v;
end;
$$;

notify pgrst, 'reload schema';
