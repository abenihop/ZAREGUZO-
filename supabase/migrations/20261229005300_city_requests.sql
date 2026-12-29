-- "Request my city": visitors ask for a route we don't run yet. Written by
-- the server with the service role (spam checks there); only admins read
-- them. The team emails everyone waiting when a route opens.
alter type public.audit_entity_type add value if not exists 'city_request';

create table if not exists public.city_requests (
  id uuid primary key default gen_random_uuid(),
  from_city text not null check (char_length(btrim(from_city)) between 2 and 80),
  to_city text not null default 'Addis Ababa' check (char_length(btrim(to_city)) between 2 and 80),
  email text not null check (char_length(email) <= 200 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  user_id uuid references public.users (id) on delete set null,
  locale text not null default 'en' check (locale in ('en', 'am')),
  created_at timestamptz not null default now(),
  notified_at timestamptz,
  notified_by uuid references public.users (id) on delete set null
);
-- One waiting request per person and route.
create unique index if not exists city_requests_one_waiting
  on public.city_requests (lower(email), lower(btrim(from_city)), lower(btrim(to_city))) where notified_at is null;
create index if not exists city_requests_route on public.city_requests (lower(btrim(from_city)), lower(btrim(to_city))) where notified_at is null;
create index if not exists city_requests_created on public.city_requests (created_at desc);

alter table public.city_requests enable row level security;
grant select on public.city_requests to authenticated;
grant all on public.city_requests to service_role;

drop policy if exists city_requests_admin_select on public.city_requests;
create policy city_requests_admin_select on public.city_requests for select to authenticated
  using (public.is_admin() and public.is_active_user());

-- Service role: delete requests 90 days after the route-open email, and any
-- request older than 2 years.
create or replace function public.purge_old_city_requests()
returns integer language sql security definer set search_path = public as $$
  with gone as (
    delete from public.city_requests
     where (notified_at is not null and notified_at < now() - interval '90 days')
        or created_at < now() - interval '2 years'
    returning 1)
  select count(*)::int from gone;
$$;
revoke all on function public.purge_old_city_requests() from public, anon, authenticated;
grant execute on function public.purge_old_city_requests() to service_role;

-- Deleting an account also removes its city requests (by account or email).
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
  delete from public.support_tickets where user_id = p_user;
  delete from public.city_requests
   where user_id = p_user or lower(email) = (select lower(email) from public.users where id = p_user);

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
