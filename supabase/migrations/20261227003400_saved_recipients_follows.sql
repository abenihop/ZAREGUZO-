-- Saved recipients (reused when naming who collects a parcel) and
-- favourite travellers (followers are emailed when they post a trip).

create table if not exists public.saved_recipients (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  full_name text not null check (char_length(btrim(full_name)) between 2 and 100),
  phone text not null check (char_length(btrim(phone)) between 6 and 30),
  email text check (email is null or char_length(email) <= 200),
  last_used_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create unique index if not exists saved_recipients_unique on public.saved_recipients (user_id, lower(full_name), phone);
alter table public.saved_recipients enable row level security;
grant select, delete on public.saved_recipients to authenticated;
grant all on public.saved_recipients to service_role;
create policy saved_recipients_own_select on public.saved_recipients for select to authenticated
  using (user_id = (select auth.uid()) and public.is_active_user());
create policy saved_recipients_own_delete on public.saved_recipients for delete to authenticated
  using (user_id = (select auth.uid()));

create table if not exists public.traveller_follows (
  follower_id uuid not null references public.users (id) on delete cascade,
  traveller_id uuid not null references public.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, traveller_id),
  check (follower_id <> traveller_id)
);
create index if not exists traveller_follows_traveller on public.traveller_follows (traveller_id);
alter table public.traveller_follows enable row level security;
grant select, insert, delete on public.traveller_follows to authenticated;
grant all on public.traveller_follows to service_role;
create policy traveller_follows_own_select on public.traveller_follows for select to authenticated
  using (follower_id = (select auth.uid()));
create policy traveller_follows_own_insert on public.traveller_follows for insert to authenticated
  with check (follower_id = (select auth.uid()) and public.is_active_user());
create or replace function public.traveller_follows_limit()
returns trigger language plpgsql set search_path = public as $$
begin
  if (select count(*) from public.traveller_follows where follower_id = new.follower_id) >= 50 then
    raise exception 'You can follow up to 50 travellers';
  end if;
  return new;
end $$;
drop trigger if exists traveller_follows_limit on public.traveller_follows;
create trigger traveller_follows_limit before insert on public.traveller_follows
  for each row execute function public.traveller_follows_limit();

create policy traveller_follows_own_delete on public.traveller_follows for delete to authenticated
  using (follower_id = (select auth.uid()));

-- Naming a recipient on a booking also saves them for next time (max 20).
create or replace function public.match_recipients_save()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_sender uuid;
begin
  select sender_id into v_sender from public.matches where id = new.match_id;
  if v_sender is null then return null; end if;
  insert into public.saved_recipients (user_id, full_name, phone, email)
  values (v_sender, new.full_name, new.phone, new.email)
  on conflict (user_id, lower(full_name), phone) do update set email = excluded.email, last_used_at = now();
  delete from public.saved_recipients where id in (
    select id from public.saved_recipients where user_id = v_sender order by last_used_at desc offset 20);
  return null;
end $$;
drop trigger if exists match_recipients_save on public.match_recipients;
create trigger match_recipients_save after insert or update of full_name, phone, email on public.match_recipients
  for each row execute function public.match_recipients_save();

-- Recipients already named on bookings become saved recipients.
insert into public.saved_recipients (user_id, full_name, phone, email, last_used_at)
select distinct on (m.sender_id, lower(r.full_name), r.phone) m.sender_id, r.full_name, r.phone, r.email, coalesce(m.updated_at, now())
  from public.match_recipients r join public.matches m on m.id = r.match_id
 where r.phone is not null and char_length(btrim(r.phone)) >= 6
 order by m.sender_id, lower(r.full_name), r.phone, m.updated_at desc
on conflict do nothing;

-- Account deletion also removes saved recipients and follows.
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
  delete from public.saved_recipients where user_id = p_user;
  delete from public.traveller_follows where follower_id = p_user or traveller_id = p_user;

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
