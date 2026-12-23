-- "I've paid": the sender tells us they've sent a manual payment, so admins
-- know which bank / telebirr / cash payments to look for. Reporting never
-- moves money or changes the payment status: an admin still checks the
-- account and marks it as received (admin_mark_payment_held).

alter table public.payments
  add column if not exists sender_reported_paid_at timestamptz,
  add column if not exists sender_payment_note text
    check (sender_payment_note is null or char_length(sender_payment_note) <= 200);

create index if not exists payments_to_check_idx on public.payments (sender_reported_paid_at)
  where status = 'pending' and sender_reported_paid_at is not null;

create or replace function public.report_payment_sent(p_match_id uuid, p_note text default null)
returns timestamptz
language plpgsql security definer set search_path = public as $$
declare
  v_payment public.payments;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if auth.uid() is null or not public.is_active_user() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if v_note is not null and char_length(v_note) > 200 then
    raise exception 'Keep the note under 200 characters' using errcode = '22023';
  end if;

  select p.* into v_payment from public.payments p
    join public.matches m on m.id = p.match_id
   where p.match_id = p_match_id and p.payer_id = auth.uid()
     and m.status = 'pending_payment'
   for update of p;
  if not found then
    raise exception 'Booking not found' using errcode = 'P0002';
  end if;
  if v_payment.status <> 'pending' then
    raise exception 'This payment is no longer waiting' using errcode = 'P0001';
  end if;
  if v_payment.method not in ('bank_transfer', 'telebirr', 'cash') then
    raise exception 'Choose how you paid first' using errcode = 'P0001';
  end if;

  update public.payments
     set sender_reported_paid_at = coalesce(sender_reported_paid_at, now()),
         sender_payment_note = coalesce(v_note, sender_payment_note)
   where id = v_payment.id
  returning sender_reported_paid_at into v_payment.sender_reported_paid_at;
  return v_payment.sender_reported_paid_at;
end $$;

revoke all on function public.report_payment_sent(uuid, text) from public, anon;
grant execute on function public.report_payment_sent(uuid, text) to authenticated;
