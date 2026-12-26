-- Self-service account deletion (UK GDPR right to erasure). The member row is
-- anonymised, not removed: bookings, payments, handovers and the audit log
-- must be kept for accounting and legal claims, and they reference it.
-- Personal extras are deleted: ID documents (files removed by the app),
-- route alerts, payout details, invite code. Open trips and items are
-- cancelled. Logging in is blocked.

alter table public.users add column if not exists deleted_at timestamptz;

-- What stops a member deleting their account right now.
create or replace function public.account_deletion_blockers(p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'staff', (select role in ('admin', 'hub_staff') from public.users where id = p_user),
    'active_bookings', (
      select count(*) from public.matches m
       where (m.sender_id = p_user or m.traveler_id = p_user)
         and (m.status in ('pending_payment', 'paid_escrow', 'handed_to_traveler', 'in_transit', 'disputed')
              or (m.status = 'delivered' and exists (
                    select 1 from public.payments p where p.match_id = m.id and p.status in ('pending', 'held_in_escrow'))))),
    'open_disputes', (
      select count(*) from public.disputes d join public.matches m on m.id = d.match_id
       where (m.sender_id = p_user or m.traveler_id = p_user) and d.status in ('open', 'under_review'))
  );
$$;
revoke all on function public.account_deletion_blockers(uuid) from public, anon;
grant execute on function public.account_deletion_blockers(uuid) to authenticated, service_role;

create or replace function public.my_account_deletion_blockers()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$ select public.account_deletion_blockers(auth.uid()); $$;
revoke all on function public.my_account_deletion_blockers() from public, anon;
grant execute on function public.my_account_deletion_blockers() to authenticated;

-- Service role only: anonymises the member and returns the storage files
-- the app must remove.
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
revoke all on function public.delete_account(uuid) from public, anon, authenticated;
grant execute on function public.delete_account(uuid) to service_role;

notify pgrst, 'reload schema';
