-- Cancellation requests for paid bookings. Before the parcel is handed to
-- the traveller, either person can ask to cancel; an admin approves with a
-- full or partial refund, or refuses. A partial refund leaves the rest for
-- the traveller, paid through payout tracking. After the handover, members
-- open a dispute instead.

alter table public.payments
  add column if not exists refund_amount numeric(12,2) check (refund_amount is null or refund_amount >= 0),
  add column if not exists refunded_at timestamptz;

create table if not exists public.cancellation_requests (
  id             uuid primary key default gen_random_uuid(),
  match_id       uuid not null references public.matches(id) on delete cascade,
  requested_by   uuid not null references public.users(id),
  reason         text not null check (reason in ('plans_changed', 'flight_changed', 'item_not_ready', 'other_person', 'other')),
  details        text check (details is null or char_length(details) <= 1000),
  status         text not null default 'pending' check (status in ('pending', 'approved', 'refused', 'withdrawn', 'closed')),
  refund_amount  numeric(12,2),
  decision_note  text check (decision_note is null or char_length(decision_note) <= 1000),
  decided_by     uuid references public.users(id),
  decided_at     timestamptz,
  created_at     timestamptz not null default now()
);
create unique index if not exists cancellation_requests_one_pending on public.cancellation_requests (match_id) where status = 'pending';
create index if not exists cancellation_requests_status_idx on public.cancellation_requests (status, created_at);
alter table public.cancellation_requests enable row level security;
grant select on public.cancellation_requests to authenticated;
grant all on public.cancellation_requests to service_role;
drop policy if exists cancellation_requests_read on public.cancellation_requests;
create policy cancellation_requests_read on public.cancellation_requests for select to authenticated
  using (public.is_active_user() and (public.is_match_party(match_id) or public.is_admin()));

-- A party asks to cancel a paid booking that hasn't been handed over yet.
create or replace function public.request_cancellation(p_match uuid, p_reason text, p_details text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_match public.matches;
  v_id uuid;
begin
  if v_uid is null or not public.is_active_user() then
    raise exception 'Please sign in with an active account' using errcode = '42501';
  end if;
  select * into v_match from public.matches where id = p_match for update;
  if v_match.id is null or v_uid not in (v_match.sender_id, v_match.traveler_id) then
    raise exception 'Booking not found' using errcode = 'P0002';
  end if;
  if v_match.status <> 'paid_escrow' then
    raise exception 'not_cancellable' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.cancellation_requests where match_id = p_match and status = 'pending') then
    raise exception 'already_requested' using errcode = 'P0001';
  end if;
  if (select count(*) from public.cancellation_requests where match_id = p_match) >= 3 then
    raise exception 'too_many' using errcode = 'P0001';
  end if;
  if p_reason not in ('plans_changed', 'flight_changed', 'item_not_ready', 'other_person', 'other') then
    raise exception 'Invalid reason' using errcode = '22023';
  end if;
  if p_reason = 'other' and char_length(btrim(coalesce(p_details, ''))) < 5 then
    raise exception 'details_required' using errcode = '22023';
  end if;
  insert into public.cancellation_requests (match_id, requested_by, reason, details)
  values (p_match, v_uid, p_reason, nullif(btrim(coalesce(p_details, '')), ''))
  returning id into v_id;
  perform public.write_audit('match', p_match, 'cancellation_requested', jsonb_build_object('request', v_id, 'reason', p_reason));
  return v_id;
end $$;

-- The person who asked can withdraw while it's pending.
create or replace function public.withdraw_cancellation(p_request uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_req public.cancellation_requests;
begin
  select * into v_req from public.cancellation_requests where id = p_request for update;
  if v_req.id is null or v_req.requested_by <> auth.uid() or not public.is_active_user() then
    raise exception 'Request not found' using errcode = 'P0002';
  end if;
  if v_req.status <> 'pending' then raise exception 'not_pending' using errcode = 'P0001'; end if;
  update public.cancellation_requests set status = 'withdrawn', decided_at = now() where id = p_request;
  perform public.write_audit('match', v_req.match_id, 'cancellation_withdrawn', jsonb_build_object('request', p_request));
end $$;

-- Admin decision. Approve: refund p_refund (full or partial) and cancel the
-- booking; the space goes back on the trip and the item reopens.
create or replace function public.admin_decide_cancellation(p_request uuid, p_approve boolean, p_refund numeric default null, p_note text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_req public.cancellation_requests;
  v_match public.matches;
  v_pay public.payments;
  v_refund numeric;
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  select * into v_req from public.cancellation_requests where id = p_request for update;
  if v_req.id is null then raise exception 'Request not found' using errcode = 'P0002'; end if;
  if v_req.status <> 'pending' then raise exception 'This request has already been decided' using errcode = 'P0001'; end if;

  if not p_approve then
    if char_length(btrim(coalesce(p_note, ''))) < 5 then
      raise exception 'Give the members a reason for refusing' using errcode = '22023';
    end if;
    update public.cancellation_requests
       set status = 'refused', decision_note = btrim(p_note), decided_by = auth.uid(), decided_at = now()
     where id = p_request;
    perform public.write_audit('match', v_req.match_id, 'cancellation_refused', jsonb_build_object('request', p_request, 'note', btrim(p_note)));
    return jsonb_build_object('ok', true, 'approved', false);
  end if;

  select * into v_match from public.matches where id = v_req.match_id for update;
  if v_match.status <> 'paid_escrow' then
    raise exception 'The booking has moved on (now %), so it can no longer be cancelled this way', v_match.status using errcode = 'P0001';
  end if;
  select * into v_pay from public.payments where match_id = v_req.match_id for update;
  if v_pay.id is null or v_pay.status <> 'held_in_escrow' then
    raise exception 'The payment is not in escrow' using errcode = 'P0001';
  end if;
  v_refund := round(coalesce(p_refund, v_pay.amount), 2);
  if v_refund <= 0 or v_refund > v_pay.amount then
    raise exception 'The refund must be more than 0 and at most %', v_pay.amount using errcode = '22023';
  end if;

  update public.cancellation_requests
     set status = 'approved', refund_amount = v_refund, decision_note = nullif(btrim(coalesce(p_note, '')), ''),
         decided_by = auth.uid(), decided_at = now()
   where id = p_request;
  -- The payment trigger moves the booking to 'refunded', which frees the space and reopens the item.
  update public.payments set refund_amount = v_refund, refunded_at = now(), status = 'refunded' where id = v_pay.id;
  perform public.write_audit('payment', v_pay.id, 'cancellation_refund',
    jsonb_build_object('request', p_request, 'refund', v_refund, 'amount', v_pay.amount, 'note', nullif(btrim(coalesce(p_note, '')), '')));
  return jsonb_build_object('ok', true, 'approved', true, 'refund', v_refund, 'kept', v_pay.amount - v_refund);
end $$;

-- If the booking moves on (handed over, disputed, cancelled) while a request
-- is waiting, close the request.
create or replace function public.cancellation_requests_close_on_move()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status and old.status = 'paid_escrow' then
    update public.cancellation_requests
       set status = 'closed', decided_at = now(), decision_note = coalesce(decision_note, 'The booking moved on before a decision.')
     where match_id = new.id and status = 'pending';
  end if;
  return new;
end $$;
drop trigger if exists cancellation_requests_close_on_move on public.matches;
create trigger cancellation_requests_close_on_move after update of status on public.matches
  for each row execute function public.cancellation_requests_close_on_move();

revoke all on function public.request_cancellation(uuid, text, text) from public, anon;
revoke all on function public.withdraw_cancellation(uuid) from public, anon;
revoke all on function public.admin_decide_cancellation(uuid, boolean, numeric, text) from public, anon;
revoke all on function public.cancellation_requests_close_on_move() from public, anon, authenticated;
grant execute on function public.request_cancellation(uuid, text, text) to authenticated, service_role;
grant execute on function public.withdraw_cancellation(uuid) to authenticated, service_role;
grant execute on function public.admin_decide_cancellation(uuid, boolean, numeric, text) to authenticated, service_role;

-- Payouts: a partial refund leaves the rest for the traveller.
create or replace function public.record_payout(
  p_payment_id uuid, p_paid_on date, p_method text, p_reference text, p_amount numeric default null, p_note text default null
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_pay public.payments;
  v_existing public.payouts;
  v_amount numeric;
  v_max numeric;
  v_from timestamptz;
  v_id uuid;
begin
  if not public.is_admin() then raise exception 'Only admins can record payouts' using errcode = '42501'; end if;
  select * into v_pay from public.payments where id = p_payment_id for update;
  if not found then raise exception 'Payment not found'; end if;
  if v_pay.status = 'released' then
    v_max := v_pay.amount; v_from := v_pay.released_at;
    v_amount := coalesce(p_amount, v_pay.amount - v_pay.platform_fee);
  elsif v_pay.status = 'refunded' and v_pay.refund_amount is not null and v_pay.refund_amount < v_pay.amount then
    v_max := v_pay.amount - v_pay.refund_amount; v_from := v_pay.refunded_at;
    v_amount := coalesce(p_amount, v_max);
  else
    raise exception 'Record a payout only after the payment is released to the traveller';
  end if;
  if p_paid_on is null or p_paid_on > current_date or p_paid_on < (v_from at time zone 'utc')::date - 1 then
    raise exception 'The payout date must be between the release date and today';
  end if;
  if v_amount <= 0 or v_amount > v_max then raise exception 'The payout amount is not valid'; end if;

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
