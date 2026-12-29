-- Notification centre: the bell in the navbar and /dashboard/notifications.
-- Rows are written by the database (triggers below) or the server (service
-- role); members can only read their own and mark them read. Each event is
-- written once per person (dedupe_key). Text is stored in English and shown
-- translated from type + metadata.

create table if not exists public.notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.users (id) on delete cascade,
  type        text not null check (char_length(type) between 2 and 40),
  title       text not null check (char_length(title) between 1 and 200),
  body        text not null default '' check (char_length(body) <= 500),
  link        text check (link is null or (link like '/%' and link not like '//%' and char_length(link) <= 300)),
  is_read     boolean not null default false,
  metadata    jsonb,
  dedupe_key  text,
  created_at  timestamptz not null default now()
);
create index if not exists notifications_user_idx on public.notifications (user_id, is_read, created_at desc);
create unique index if not exists notifications_once on public.notifications (user_id, dedupe_key) where dedupe_key is not null;
alter table public.notifications enable row level security;
revoke all on public.notifications from anon, authenticated;
grant select on public.notifications to authenticated;
grant update (is_read) on public.notifications to authenticated;
grant all on public.notifications to service_role;
drop policy if exists notifications_read on public.notifications;
create policy notifications_read on public.notifications for select to authenticated
  using (user_id = (select auth.uid()) and public.is_active_user());
drop policy if exists notifications_mark_read on public.notifications;
create policy notifications_mark_read on public.notifications for update to authenticated
  using (user_id = (select auth.uid()) and public.is_active_user())
  with check (user_id = (select auth.uid()));

-- Live badge updates (row level security still applies to every subscriber).
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables
                      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notifications') then
    alter publication supabase_realtime add table public.notifications;
  end if;
end $$;

-- Old read notifications are tidied away after 90 days (unread after a year).
create or replace function public.purge_old_notifications()
returns integer language sql security definer set search_path = public as $$
  with d as (delete from public.notifications
              where (is_read and created_at < now() - interval '90 days') or created_at < now() - interval '365 days'
              returning 1)
  select count(*)::int from d;
$$;
revoke all on function public.purge_old_notifications() from public, anon, authenticated;
grant execute on function public.purge_old_notifications() to service_role;

create or replace function public.notify(p_user uuid, p_type text, p_title text, p_body text, p_link text, p_meta jsonb default '{}'::jsonb, p_key text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_user is null then return; end if;
  insert into public.notifications (user_id, type, title, body, link, metadata, dedupe_key)
  values (p_user, p_type, left(p_title, 200), left(coalesce(p_body, ''), 500), p_link, coalesce(p_meta, '{}'::jsonb), p_key)
  on conflict (user_id, dedupe_key) where dedupe_key is not null do nothing;
exception when others then
  -- A notification must never block the change that caused it.
  raise warning 'notify % for %: %', p_type, p_user, sqlerrm;
end $$;
revoke all on function public.notify(uuid, text, text, text, text, jsonb, text) from public, anon, authenticated;
grant execute on function public.notify(uuid, text, text, text, text, jsonb, text) to service_role;

create or replace function public.route_label(p_trip uuid)
returns text language sql stable security definer set search_path = public as $$
  select departure_city || ' → ' || destination_city from public.trips where id = p_trip;
$$;
revoke all on function public.route_label(uuid) from public, anon, authenticated;

-- ID check decisions
create or replace function public.users_notify_kyc()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.kyc_status is distinct from old.kyc_status and new.kyc_status in ('approved', 'rejected') then
    perform public.notify(new.id, 'kyc_' || new.kyc_status::text,
      case when new.kyc_status = 'approved' then 'Your ID is verified' else 'Your ID check needs another look' end,
      case when new.kyc_status = 'approved' then 'You can now post and book.' else coalesce(new.kyc_rejection_reason, 'Please upload your documents again.') end,
      '/dashboard/kyc', jsonb_build_object('reason', new.kyc_rejection_reason),
      'kyc:' || new.kyc_status::text || ':' || coalesce(new.kyc_reviewed_at, now())::text);
  end if;
  return null;
end $$;
revoke all on function public.users_notify_kyc() from public, anon, authenticated;
drop trigger if exists users_notify_kyc on public.users;
create trigger users_notify_kyc after update of kyc_status on public.users
  for each row execute function public.users_notify_kyc();

-- Booking changes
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
    perform public.notify(new.sender_id, 'new_match', 'New booking', v_route, v_link, v_meta || jsonb_build_object('name', v_traveller), k || 'created');
    perform public.notify(new.traveler_id, 'new_match', 'New booking', v_route, v_link, v_meta || jsonb_build_object('name', v_sender), k || 'created');
    return null;
  end if;
  if new.status is not distinct from old.status then return null; end if;
  case new.status
    when 'paid_escrow' then
      perform public.notify(new.traveler_id, 'payment_held', 'Payment held in escrow', v_route, v_link, v_meta || jsonb_build_object('role', 'traveller'), k || 'paid');
      perform public.notify(new.sender_id, 'payment_held', 'Your payment is held in escrow', v_route, v_link, v_meta || jsonb_build_object('role', 'sender'), k || 'paid');
    when 'handed_to_traveler' then
      perform public.notify(new.sender_id, 'handed', v_traveller || ' has your parcel', v_route, v_link, v_meta || jsonb_build_object('name', v_traveller), k || 'handed');
    when 'delivered' then
      perform public.notify(new.sender_id, 'delivered', 'Your parcel was collected', v_route, v_link, v_meta, k || 'delivered');
    when 'cancelled', 'refunded' then
      if old.status <> 'disputed' then
        perform public.notify(new.sender_id, 'booking_cancelled', 'Booking cancelled', v_route, v_link, v_meta, k || 'cancelled');
        perform public.notify(new.traveler_id, 'booking_cancelled', 'Booking cancelled', v_route, v_link, v_meta, k || 'cancelled');
      end if;
    else null;
  end case;
  return null;
end $$;
revoke all on function public.matches_notify() from public, anon, authenticated;
drop trigger if exists matches_notify on public.matches;
create trigger matches_notify after insert or update of status on public.matches
  for each row execute function public.matches_notify();

create or replace function public.payments_notify()
returns trigger language plpgsql security definer set search_path = public as $$
declare m public.matches;
begin
  if new.status = 'released' and old.status is distinct from 'released' then
    select * into m from public.matches where id = new.match_id;
    perform public.notify(m.traveler_id, 'payment_released', 'Payment released to you', coalesce(public.route_label(m.trip_id), ''),
      '/dashboard/matches/' || m.id, jsonb_build_object('match_id', m.id, 'route', public.route_label(m.trip_id)), 'match:' || m.id || ':released');
  end if;
  return null;
end $$;
revoke all on function public.payments_notify() from public, anon, authenticated;
drop trigger if exists payments_notify on public.payments;
create trigger payments_notify after update of status on public.payments
  for each row execute function public.payments_notify();

create or replace function public.payouts_notify()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.notify(new.traveller_id, 'payout_paid', 'Payout sent', 'Ref ' || new.reference,
    '/dashboard/matches/' || new.match_id, jsonb_build_object('match_id', new.match_id, 'reference', new.reference, 'paid_on', new.paid_on), 'payout:' || new.id);
  return null;
end $$;
revoke all on function public.payouts_notify() from public, anon, authenticated;
drop trigger if exists payouts_notify on public.payouts;
create trigger payouts_notify after insert on public.payouts
  for each row execute function public.payouts_notify();

create or replace function public.delivery_photos_notify()
returns trigger language plpgsql security definer set search_path = public as $$
declare m public.matches;
begin
  select * into m from public.matches where id = new.match_id;
  perform public.notify(m.sender_id, 'collection_photo', 'Recipient added a photo of your parcel', coalesce(public.route_label(m.trip_id), ''),
    '/dashboard/matches/' || m.id || '#delivery-photos', jsonb_build_object('match_id', m.id, 'route', public.route_label(m.trip_id)), 'photo:' || m.id);
  return null;
end $$;
revoke all on function public.delivery_photos_notify() from public, anon, authenticated;
drop trigger if exists delivery_photos_notify on public.delivery_photos;
create trigger delivery_photos_notify after insert on public.delivery_photos
  for each row execute function public.delivery_photos_notify();

create or replace function public.disputes_notify()
returns trigger language plpgsql security definer set search_path = public as $$
declare m public.matches; v_meta jsonb;
begin
  select * into m from public.matches where id = new.match_id;
  v_meta := jsonb_build_object('match_id', m.id, 'route', public.route_label(m.trip_id), 'outcome', new.status);
  if tg_op = 'INSERT' then
    perform public.notify(m.sender_id, 'dispute_opened', 'Dispute opened', 'Our team will review.', '/dashboard/matches/' || m.id, v_meta, 'dispute:' || new.id || ':opened');
    perform public.notify(m.traveler_id, 'dispute_opened', 'Dispute opened', 'Our team will review.', '/dashboard/matches/' || m.id, v_meta, 'dispute:' || new.id || ':opened');
  elsif new.status in ('resolved_traveler', 'resolved_sender', 'resolved_split', 'closed') and old.status is distinct from new.status then
    perform public.notify(m.sender_id, 'dispute_resolved', 'Dispute resolved', '', '/dashboard/matches/' || m.id, v_meta, 'dispute:' || new.id || ':resolved');
    perform public.notify(m.traveler_id, 'dispute_resolved', 'Dispute resolved', '', '/dashboard/matches/' || m.id, v_meta, 'dispute:' || new.id || ':resolved');
  end if;
  return null;
end $$;
revoke all on function public.disputes_notify() from public, anon, authenticated;
drop trigger if exists disputes_notify on public.disputes;
create trigger disputes_notify after insert or update of status on public.disputes
  for each row execute function public.disputes_notify();

-- New chat message: one notification per conversation until it's read.
create or replace function public.messages_notify()
returns trigger language plpgsql security definer set search_path = public as $$
declare m public.matches; v_to uuid; v_name text; v_id uuid;
begin
  if new.sender_id is null then return null; end if;
  select * into m from public.matches where id = new.match_id;
  v_to := case when new.sender_id = m.sender_id then m.traveler_id else m.sender_id end;
  v_name := coalesce(public.first_name_of(new.sender_id), 'Someone');
  select id into v_id from public.notifications
   where user_id = v_to and type = 'new_message' and not is_read and metadata->>'match_id' = m.id::text
   order by created_at desc limit 1;
  if v_id is not null then
    update public.notifications
       set created_at = now(), body = left(new.body, 140),
           metadata = metadata || jsonb_build_object('count', coalesce((metadata->>'count')::int, 1) + 1)
     where id = v_id;
  else
    perform public.notify(v_to, 'new_message', 'New message from ' || v_name, left(new.body, 140), '/dashboard/matches/' || m.id || '#chat',
      jsonb_build_object('match_id', m.id, 'name', v_name, 'count', 1), 'msg:' || new.id);
  end if;
  return null;
end $$;
revoke all on function public.messages_notify() from public, anon, authenticated;
drop trigger if exists messages_notify on public.messages;
create trigger messages_notify after insert on public.messages
  for each row execute function public.messages_notify();

-- A followed traveller posts a trip.
create or replace function public.trips_notify_followers()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_name text := coalesce(public.first_name_of(new.traveler_id), 'A traveller');
begin
  insert into public.notifications (user_id, type, title, body, link, metadata, dedupe_key)
  select f.follower_id, 'trip_posted', v_name || ' posted a new trip', new.departure_city || ' → ' || new.destination_city,
         '/live-journeys/' || new.id,
         jsonb_build_object('trip_id', new.id, 'name', v_name, 'route', new.departure_city || ' → ' || new.destination_city, 'date', new.flight_date),
         'trip:' || new.id
    from public.traveller_follows f
    join public.users u on u.id = f.follower_id and u.account_status = 'active'
   where f.traveller_id = new.traveler_id
  on conflict (user_id, dedupe_key) where dedupe_key is not null do nothing;
  return null;
exception when others then
  raise warning 'trips_notify_followers: %', sqlerrm;
  return null;
end $$;
revoke all on function public.trips_notify_followers() from public, anon, authenticated;
drop trigger if exists trips_notify_followers on public.trips;
create trigger trips_notify_followers after insert on public.trips
  for each row execute function public.trips_notify_followers();

-- Members' messages always carry their author, even if the request leaves it out.
create or replace function public.messages_guard()
returns trigger language plpgsql set search_path = public as $$
declare
  v_match public.matches;
  v_mask  record;
begin
  if tg_op = 'INSERT' then
    -- System lines come only from the database itself; a member's message is always theirs.
    if public.is_privileged_session() and new.system_event is not null then
      new.sender_id := null;
      new.contains_contact_info := false;
      return new;
    end if;
    if not public.is_privileged_session() then
      if new.system_event is not null then
        raise exception 'You are not part of this conversation' using errcode = '42501';
      end if;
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

notify pgrst, 'reload schema';
