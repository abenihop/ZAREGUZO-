-- Recipient details: the sender names who collects the parcel at the
-- destination (e.g. a family member in Addis Ababa). The recipient doesn't
-- need an account: they get a private tracking link (and the collection code
-- once the booking is paid). Hub staff see the recipient's name to check ID
-- at collection. Phone and email are removed 90 days after delivery.

create table if not exists public.match_recipients (
  match_id uuid primary key references public.matches (id) on delete cascade,
  full_name text not null check (char_length(btrim(full_name)) between 2 and 100),
  phone text not null check (char_length(btrim(phone)) between 6 and 30),
  email text check (email is null or (char_length(email) <= 200 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$')),
  track_token text not null unique default (replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '')),
  notified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.match_recipients enable row level security;
revoke all on public.match_recipients from anon, authenticated;
grant all on public.match_recipients to service_role;

-- Sender adds or changes the recipient (until the parcel is collected).
create or replace function public.set_match_recipient(p_match uuid, p_name text, p_phone text, p_email text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  m public.matches;
  r public.match_recipients;
begin
  if auth.uid() is null or not public.is_active_user() then
    raise exception 'Please log in' using errcode = '42501';
  end if;
  select * into m from public.matches where id = p_match;
  if m.id is null or m.sender_id <> auth.uid() then
    raise exception 'Only the sender can name the recipient' using errcode = '42501';
  end if;
  if m.status in ('delivered', 'cancelled', 'refunded') then
    raise exception 'This booking can no longer be changed';
  end if;
  insert into public.match_recipients (match_id, full_name, phone, email)
  values (p_match, btrim(p_name), btrim(p_phone), nullif(lower(btrim(coalesce(p_email, ''))), ''))
  on conflict (match_id) do update
    set full_name = excluded.full_name, phone = excluded.phone, email = excluded.email,
        notified_at = case when match_recipients.email is distinct from excluded.email then null else match_recipients.notified_at end,
        updated_at = now()
  returning * into r;
  perform public.write_audit('match', p_match, 'recipient_set', jsonb_build_object('has_email', r.email is not null));
  return to_jsonb(r);
end;
$$;
revoke all on function public.set_match_recipient(uuid, text, text, text) from public, anon;
grant execute on function public.set_match_recipient(uuid, text, text, text) to authenticated;

-- Who sees what: the sender and admins everything; the traveller the name,
-- and the phone once contact details are shared or the parcel is on its way;
-- hub staff the name only.
create or replace function public.get_match_recipient(p_match uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  m public.matches;
  r public.match_recipients;
begin
  if auth.uid() is null or not public.is_active_user() then return null; end if;
  select * into m from public.matches where id = p_match;
  select * into r from public.match_recipients where match_id = p_match;
  if m.id is null or r.match_id is null then return null; end if;
  if m.sender_id = auth.uid() or public.is_admin() then
    return jsonb_build_object('full_name', r.full_name, 'phone', r.phone, 'email', r.email, 'track_token', r.track_token, 'notified_at', r.notified_at);
  elsif m.traveler_id = auth.uid() then
    return jsonb_build_object('full_name', r.full_name,
      'phone', case when m.contact_revealed_at is not null or m.status in ('handed_to_traveler', 'in_transit', 'delivered') then r.phone end);
  elsif public.is_hub_staff() then
    return jsonb_build_object('full_name', r.full_name);
  end if;
  return null;
end;
$$;
revoke all on function public.get_match_recipient(uuid) from public, anon;
grant execute on function public.get_match_recipient(uuid) to authenticated;

-- Public tracking page for the recipient (the token is the secret).
create or replace function public.recipient_tracking(p_token text)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'match_id', m.id,
    'status', m.status,
    'recipient', split_part(r.full_name, ' ', 1),
    'sender', public.short_name(su.full_name),
    'traveller', public.short_name(tu.full_name),
    'from', t.departure_city,
    'to', t.destination_city,
    'flight_date', t.flight_date,
    'dropped_off_at', (select min(h.handover_at) from public.handovers h where h.match_id = m.id and h.handover_type = 'drop_off'),
    'collected_at', (select min(h.handover_at) from public.handovers h where h.match_id = m.id and h.handover_type = 'collection'),
    'collection_code', case when m.status in ('paid_escrow', 'handed_to_traveler', 'in_transit') then c.collection_code end
  )
  from public.match_recipients r
  join public.matches m on m.id = r.match_id
  join public.trips t on t.id = m.trip_id
  join public.users su on su.id = m.sender_id
  join public.users tu on tu.id = m.traveler_id
  left join public.match_codes c on c.match_id = m.id
  where length(p_token) = 64 and r.track_token = p_token;
$$;
revoke all on function public.recipient_tracking(text) from public;
grant execute on function public.recipient_tracking(text) to anon, authenticated;

-- Service role: remove phone numbers and emails we no longer need.
create or replace function public.purge_old_recipients()
returns integer
language sql
security definer
set search_path = public
as $$
  with gone as (
    delete from public.match_recipients r using public.matches m
     where m.id = r.match_id
       and ((m.status = 'delivered' and m.updated_at < now() - interval '90 days')
         or (m.status in ('cancelled', 'refunded') and m.updated_at < now() - interval '30 days'))
    returning 1
  )
  select count(*)::int from gone;
$$;
revoke all on function public.purge_old_recipients() from public, anon, authenticated;
grant execute on function public.purge_old_recipients() to service_role;

-- Account deletion also removes recipients the member named.
create or replace function public.delete_account(p_user uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  b jsonb := public.account_deletion_blockers(p_user);
  v_files jsonb;
begin
  if not exists (select 1 from public.users where id = p_user and deleted_at is null) then
    raise exception 'Account not found or already deleted';
  end if;
  if (b ->> 'staff')::boolean then
    raise exception 'Staff accounts are closed by an administrator';
  end if;
  if (b ->> 'active_bookings')::int > 0 or (b ->> 'open_disputes')::int > 0 then
    raise exception 'Finish your bookings in progress before deleting your account';
  end if;

  select jsonb_build_object(
    'kyc', coalesce((select jsonb_agg(file_url) from public.kyc_documents where user_id = p_user and file_url is not null and deleted_at is null), '[]'::jsonb),
    'selfies', coalesce((select jsonb_agg(selfie_file_url) from public.kyc_documents where user_id = p_user and selfie_file_url is not null and selfie_deleted_at is null), '[]'::jsonb),
    'items', coalesce((select jsonb_agg(u) from public.items i, unnest(i.photo_urls) u
                        where i.sender_id = p_user and not exists (select 1 from public.matches m where m.item_id = i.id)), '[]'::jsonb)
  ) into v_files;

  update public.trips set status = 'cancelled' where traveler_id = p_user and status = 'open';
  update public.items set status = 'cancelled', photo_urls = '{}'
   where sender_id = p_user and status = 'open' and not exists (select 1 from public.matches m where m.item_id = items.id);
  delete from public.kyc_documents where user_id = p_user;
  delete from public.route_alerts where user_id = p_user;
  delete from public.payout_details where user_id = p_user;
  delete from public.referral_codes where user_id = p_user;
  delete from public.chat_email_log where recipient_id = p_user;
  delete from public.match_recipients r using public.matches m where m.id = r.match_id and m.sender_id = p_user;

  update public.users set
    email = 'deleted+' || p_user::text || '@deleted.zareguzo.site',
    phone = null,
    full_name = 'Deleted member',
    country = null,
    visa_status_confirmed = false,
    route_document_valid_confirmed = false,
    kyc_status = 'not_submitted',
    kyc_rejection_reason = null,
    account_status = 'suspended',
    status_reason = 'Account deleted by the member',
    deleted_at = now()
  where id = p_user;

  perform public.write_audit('user', p_user, 'account_deleted', jsonb_build_object('by', 'member'));
  return v_files;
end;
$$;


notify pgrst, 'reload schema';
