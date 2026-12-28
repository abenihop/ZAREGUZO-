-- Collection photos: the recipient (no account, via their tracking link)
-- can add up to 3 photos of the parcel in the 7 days after collection.
-- Shown on the booking page to the sender, traveller and admins, next to
-- the hub's handover photos. Files live in the private handover-photos
-- bucket under {match_id}/recipient-*. Removed 180 days after collection.
create table if not exists public.delivery_photos (
  id          uuid primary key default gen_random_uuid(),
  match_id    uuid not null references public.matches(id) on delete cascade,
  path        text not null unique,
  added_by    text not null default 'recipient' check (added_by in ('recipient')),
  created_at  timestamptz not null default now(),
  check (path like match_id::text || '/recipient-%' and path not like '%..%')
);
create index if not exists delivery_photos_match_idx on public.delivery_photos (match_id, created_at);
alter table public.delivery_photos enable row level security;
grant select on public.delivery_photos to authenticated;
grant all on public.delivery_photos to service_role;
drop policy if exists delivery_photos_read on public.delivery_photos;
create policy delivery_photos_read on public.delivery_photos for select to authenticated
  using (public.is_active_user() and (public.is_match_party(match_id) or public.is_admin()));

-- Called by the server (service role) before giving the recipient an upload
-- link: returns the booking id if this tracking link may add a photo now.
create or replace function public.recipient_photo_check(p_token text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_match uuid; v_collected timestamptz; v_count int;
begin
  select r.match_id into v_match from public.match_recipients r where length(p_token) = 64 and r.track_token = p_token;
  if v_match is null then return jsonb_build_object('ok', false, 'error', 'not_found'); end if;
  select min(h.handover_at) into v_collected from public.handovers h where h.match_id = v_match and h.handover_type = 'collection';
  if v_collected is null then return jsonb_build_object('ok', false, 'error', 'not_collected'); end if;
  if v_collected < now() - interval '7 days' then return jsonb_build_object('ok', false, 'error', 'too_late'); end if;
  select count(*) into v_count from public.delivery_photos where match_id = v_match;
  if v_count >= 3 then return jsonb_build_object('ok', false, 'error', 'limit'); end if;
  return jsonb_build_object('ok', true, 'match_id', v_match, 'count', v_count);
end $$;
revoke all on function public.recipient_photo_check(text) from public, anon, authenticated;
grant execute on function public.recipient_photo_check(text) to service_role;

-- Records an uploaded photo (service role), re-checking the rules.
create or replace function public.recipient_photo_add(p_token text, p_path text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v jsonb; v_match uuid;
begin
  v := public.recipient_photo_check(p_token);
  if not (v->>'ok')::boolean then return v; end if;
  v_match := (v->>'match_id')::uuid;
  perform pg_advisory_xact_lock(hashtext('delivery_photos:' || v_match::text));
  if (select count(*) from public.delivery_photos where match_id = v_match) >= 3 then
    return jsonb_build_object('ok', false, 'error', 'limit');
  end if;
  insert into public.delivery_photos (match_id, path) values (v_match, p_path);
  insert into public.audit_log (entity_type, entity_id, action, performed_by, metadata)
    values ('match', v_match, 'recipient_photo_added', null, jsonb_build_object('path', p_path));
  return jsonb_build_object('ok', true, 'match_id', v_match);
end $$;
revoke all on function public.recipient_photo_add(text, text) from public, anon, authenticated;
grant execute on function public.recipient_photo_add(text, text) to service_role;

-- The tracking page also lists how many photos were added and whether more can be.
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
    'collection_code', case when m.status in ('paid_escrow', 'handed_to_traveler', 'in_transit') then c.collection_code end,
    'photo_paths', coalesce((select jsonb_agg(p.path order by p.created_at) from public.delivery_photos p where p.match_id = m.id), '[]'::jsonb)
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

-- Photos due for removal (180 days after collection). The server deletes the files, then the rows.
create or replace function public.delivery_photos_due()
returns setof public.delivery_photos language sql stable security definer set search_path = public as $$
  select p.* from public.delivery_photos p
   where exists (select 1 from public.handovers h where h.match_id = p.match_id and h.handover_type = 'collection' and h.handover_at < now() - interval '180 days')
      or p.created_at < now() - interval '200 days';
$$;
revoke all on function public.delivery_photos_due() from public, anon, authenticated;
grant execute on function public.delivery_photos_due() to service_role;
