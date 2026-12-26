-- Hourly housekeeping (run by the website's /api/cron/housekeeping, which the
-- "Release escrow" workflow calls):
--  * trips whose flight date has passed and that have no active booking are
--    marked completed (Live Journeys already hides past trips);
--  * bookings still waiting for payment 48 hours after they were made, or
--    whose flight date has passed, are cancelled, unless the sender has told
--    us they paid (an admin checks those). Cancelling returns the space to
--    the trip and reopens the item, as a manual cancellation does;
--  * reminder emails are picked once each: "pay within 24 hours" after 24
--    hours, and "your flight is tomorrow, drop-off still pending".
-- The function only selects and updates; the website sends the emails.

alter table public.matches
  add column if not exists payment_reminder_sent_at timestamptz,
  add column if not exists dropoff_reminder_sent_at timestamptz,
  add column if not exists auto_cancelled_at        timestamptz;

create or replace function public.run_housekeeping(p_payment_hours int default 48)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_hours     int := greatest(coalesce(p_payment_hours, 48), 2);
  v_today     date := (now() at time zone 'utc')::date;
  v_trips     int;
  v_cancelled uuid[];
  v_pay_rem   uuid[];
  v_drop_rem  uuid[];
begin
  -- 1. Close past trips with nothing left to deliver.
  with closed as (
    update public.trips t set status = 'completed'
     where t.status in ('open', 'matched')
       and t.flight_date < v_today
       and not exists (
         select 1 from public.matches m
          where m.trip_id = t.id
            and m.status in ('pending_payment', 'paid_escrow', 'handed_to_traveler', 'in_transit', 'disputed'))
    returning t.id
  )
  select count(*) into v_trips from closed;

  -- 2. Cancel unpaid bookings (48 h, or the flight has gone).
  with due as (
    select m.id
      from public.matches m
      join public.trips t on t.id = m.trip_id
      left join public.payments p on p.match_id = m.id
     where m.status = 'pending_payment'
       and p.sender_reported_paid_at is null
       and (m.created_at < now() - make_interval(hours => v_hours) or t.flight_date < v_today)
     for update of m skip locked
  ), upd as (
    update public.matches m set status = 'cancelled', auto_cancelled_at = now()
      from due where m.id = due.id
    returning m.id
  )
  select coalesce(array_agg(id), '{}') into v_cancelled from upd;
  if array_length(v_cancelled, 1) > 0 then
    -- the trip may now be past and empty
    update public.trips t set status = 'completed'
     where t.status in ('open', 'matched') and t.flight_date < v_today
       and t.id in (select trip_id from public.matches where id = any (v_cancelled))
       and not exists (select 1 from public.matches m where m.trip_id = t.id
                        and m.status in ('pending_payment', 'paid_escrow', 'handed_to_traveler', 'in_transit', 'disputed'));
    insert into public.audit_log (entity_type, entity_id, action, performed_by, metadata)
    select 'match', id, 'auto_cancelled_unpaid', null, jsonb_build_object('after_hours', v_hours) from unnest(v_cancelled) id;
  end if;

  -- 3. Payment reminder: halfway through the window, once.
  with due as (
    select m.id
      from public.matches m
      join public.trips t on t.id = m.trip_id
      left join public.payments p on p.match_id = m.id
     where m.status = 'pending_payment'
       and m.payment_reminder_sent_at is null
       and p.sender_reported_paid_at is null
       and m.created_at < now() - make_interval(hours => v_hours / 2)
       and t.flight_date >= v_today
  ), upd as (
    update public.matches m set payment_reminder_sent_at = now() from due where m.id = due.id returning m.id
  )
  select coalesce(array_agg(id), '{}') into v_pay_rem from upd;

  -- 4. Drop-off reminder: flight is today or tomorrow and the parcel isn't with the traveller yet.
  with due as (
    select m.id
      from public.matches m
      join public.trips t on t.id = m.trip_id
     where m.status = 'paid_escrow'
       and m.dropoff_reminder_sent_at is null
       and t.flight_date between v_today and v_today + 1
  ), upd as (
    update public.matches m set dropoff_reminder_sent_at = now() from due where m.id = due.id returning m.id
  )
  select coalesce(array_agg(id), '{}') into v_drop_rem from upd;

  return jsonb_build_object(
    'trips_completed', v_trips,
    'cancelled', to_jsonb(v_cancelled),
    'payment_reminders', to_jsonb(v_pay_rem),
    'dropoff_reminders', to_jsonb(v_drop_rem),
    'payment_hours', v_hours
  );
end $$;

revoke all on function public.run_housekeeping(int) from public, anon, authenticated;
grant execute on function public.run_housekeeping(int) to service_role;
notify pgrst, 'reload schema';
