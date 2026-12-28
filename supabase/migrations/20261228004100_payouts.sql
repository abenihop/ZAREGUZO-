-- Payout tracking: after escrow is released, an admin records when and how
-- the traveller was paid, with the transfer reference. One payout per
-- payment; admins can correct it. Travellers read their own.
create table if not exists public.payouts (
  id            uuid primary key default gen_random_uuid(),
  payment_id    uuid not null unique references public.payments(id) on delete restrict,
  match_id      uuid not null references public.matches(id) on delete restrict,
  traveller_id  uuid not null references public.users(id),
  amount        numeric(12,2) not null check (amount > 0),
  currency      public.currency_code not null,
  method        text not null check (method in ('bank_transfer', 'telebirr', 'other')),
  reference     text not null check (char_length(btrim(reference)) between 2 and 120),
  paid_on       date not null,
  note          text check (note is null or char_length(note) <= 500),
  recorded_by   uuid references public.users(id),
  notified_at   timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists payouts_traveller_idx on public.payouts (traveller_id, paid_on desc);
create index if not exists payouts_paid_on_idx on public.payouts (paid_on desc);
alter table public.payouts enable row level security;
grant select on public.payouts to authenticated;
grant all on public.payouts to service_role;
drop policy if exists payouts_read on public.payouts;
create policy payouts_read on public.payouts for select to authenticated
  using (public.is_active_user() and (traveller_id = (select auth.uid()) or public.is_admin()));

-- Admin records (or corrects) the payout for a released payment.
create or replace function public.record_payout(
  p_payment_id uuid, p_paid_on date, p_method text, p_reference text, p_amount numeric default null, p_note text default null
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_pay public.payments;
  v_existing public.payouts;
  v_amount numeric;
  v_id uuid;
begin
  if not public.is_admin() then raise exception 'Only admins can record payouts' using errcode = '42501'; end if;
  select * into v_pay from public.payments where id = p_payment_id for update;
  if not found then raise exception 'Payment not found'; end if;
  if v_pay.status <> 'released' then raise exception 'Record a payout only after the payment is released to the traveller'; end if;
  if p_paid_on is null or p_paid_on > current_date or p_paid_on < (v_pay.released_at at time zone 'utc')::date - 1 then
    raise exception 'The payout date must be between the release date and today';
  end if;
  v_amount := coalesce(p_amount, v_pay.amount - v_pay.platform_fee);
  if v_amount <= 0 or v_amount > v_pay.amount then raise exception 'The payout amount is not valid'; end if;

  select * into v_existing from public.payouts where payment_id = p_payment_id;
  if found then
    update public.payouts set paid_on = p_paid_on, method = p_method, reference = btrim(p_reference), amount = v_amount,
           note = nullif(btrim(coalesce(p_note, '')), ''), recorded_by = auth.uid(), updated_at = now()
     where id = v_existing.id returning id into v_id;
    perform public.write_audit('payment', p_payment_id, 'payout_corrected',
      jsonb_build_object('paid_on', p_paid_on, 'method', p_method, 'reference', btrim(p_reference), 'amount', v_amount,
                         'previous', jsonb_build_object('paid_on', v_existing.paid_on, 'method', v_existing.method, 'reference', v_existing.reference, 'amount', v_existing.amount)));
    return jsonb_build_object('ok', true, 'id', v_id, 'corrected', true);
  end if;

  insert into public.payouts (payment_id, match_id, traveller_id, amount, currency, method, reference, paid_on, note, recorded_by)
  values (p_payment_id, v_pay.match_id, v_pay.payee_id, v_amount, v_pay.currency, p_method, btrim(p_reference), p_paid_on, nullif(btrim(coalesce(p_note, '')), ''), auth.uid())
  returning id into v_id;
  perform public.write_audit('payment', p_payment_id, 'payout_recorded',
    jsonb_build_object('paid_on', p_paid_on, 'method', p_method, 'reference', btrim(p_reference), 'amount', v_amount));
  return jsonb_build_object('ok', true, 'id', v_id, 'corrected', false);
end $$;
revoke all on function public.record_payout(uuid, date, text, text, numeric, text) from public, anon;
grant execute on function public.record_payout(uuid, date, text, text, numeric, text) to authenticated, service_role;
