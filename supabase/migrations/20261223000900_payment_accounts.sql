-- Where senders send manual payments (bank transfer, telebirr, cash at a hub).
-- Admins enter and edit these in /admin/payment-details; the booking page and
-- the payment email show the active ones that match the booking's currency.
-- Every change is written to the audit log, because changed bank details are
-- the classic payment-fraud trick.

alter type public.audit_entity_type add value if not exists 'payment_account';

create table if not exists public.payment_accounts (
  id            uuid primary key default gen_random_uuid(),
  method        public.payment_method not null check (method in ('bank_transfer', 'telebirr', 'cash')),
  currency      public.currency_code,           -- null = any currency
  label         text not null check (char_length(label) between 2 and 80),
  details       text not null check (char_length(details) between 3 and 1000),
  notes         text check (char_length(notes) <= 500),
  active        boolean not null default true,
  sort_order    integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists payment_accounts_lookup_idx on public.payment_accounts (method, currency) where active;

create trigger payment_accounts_updated_at before update on public.payment_accounts
  for each row execute function public.set_updated_at();
create trigger audit_payment_accounts after insert or update or delete on public.payment_accounts
  for each row execute function public.audit_row_change('payment_account');

alter table public.payment_accounts enable row level security;
grant select, insert, update, delete on public.payment_accounts to authenticated;

-- Members with a booking need to see where to pay; only admins change anything.
create policy payment_accounts_select on public.payment_accounts for select to authenticated
  using (public.is_active_user() and (active or public.is_admin()));
create policy payment_accounts_admin_insert on public.payment_accounts for insert to authenticated
  with check (public.is_active_user() and public.is_admin());
create policy payment_accounts_admin_update on public.payment_accounts for update to authenticated
  using (public.is_active_user() and public.is_admin())
  with check (public.is_active_user() and public.is_admin());
create policy payment_accounts_admin_delete on public.payment_accounts for delete to authenticated
  using (public.is_active_user() and public.is_admin());
