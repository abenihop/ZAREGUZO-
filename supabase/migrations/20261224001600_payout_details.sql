-- Where Zareguzo sends a traveller's earnings while payouts are made by hand.
-- One record per user. Only the owner and admins can read it; only the owner
-- can write it (so nobody can quietly redirect a traveller's money), and every
-- change is in the audit log.

alter type public.audit_entity_type add value if not exists 'payout_details';

create table if not exists public.payout_details (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null unique references public.users (id) on delete cascade,
  method        public.payment_method not null check (method in ('bank_transfer', 'telebirr')),
  currency      public.currency_code not null,
  account_name  text not null check (char_length(btrim(account_name)) between 2 and 120),
  details       text not null check (char_length(btrim(details)) between 3 and 600),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create trigger payout_details_updated_at before update on public.payout_details
  for each row execute function public.set_updated_at();
create trigger audit_payout_details after insert or update or delete on public.payout_details
  for each row execute function public.audit_row_change('payout_details');

-- The owner can't change whose record it is.
create or replace function public.payout_details_guard()
returns trigger language plpgsql set search_path = public as $$
begin
  if not public.is_privileged_session() then
    if tg_op = 'INSERT' then
      new.user_id := auth.uid();
    elsif new.user_id is distinct from old.user_id then
      raise exception 'Payout details cannot be moved to another account' using errcode = '42501';
    end if;
  end if;
  new.account_name := btrim(new.account_name);
  new.details := btrim(new.details);
  return new;
end $$;
create trigger payout_details_guard before insert or update on public.payout_details
  for each row execute function public.payout_details_guard();

alter table public.payout_details enable row level security;
create policy payout_details_select on public.payout_details for select to authenticated
  using (public.is_active_user() and (user_id = auth.uid() or public.is_admin()));
create policy payout_details_insert_own on public.payout_details for insert to authenticated
  with check (public.is_active_user() and user_id = auth.uid());
create policy payout_details_update_own on public.payout_details for update to authenticated
  using (public.is_active_user() and user_id = auth.uid())
  with check (user_id = auth.uid());
create policy payout_details_delete_own on public.payout_details for delete to authenticated
  using (public.is_active_user() and user_id = auth.uid());

grant select, insert, update, delete on public.payout_details to authenticated;
grant select on public.payout_details to service_role;
