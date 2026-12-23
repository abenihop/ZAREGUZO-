-- Automatic escrow release. Every hour a job releases each payment whose
-- parcel was collected more than 24 hours ago with no open dispute. The
-- payments_guard trigger still checks every release, so nothing can be paid
-- out early. Travellers are emailed once (release_notified_at), and admins get
-- a list of payouts to send while payouts are still made by hand.

alter table public.payments add column if not exists release_notified_at timestamptz;
update public.payments set release_notified_at = released_at
 where status = 'released' and release_notified_at is null;

create or replace function public.release_due_payments(p_limit int default 200)
returns table (payment_id uuid, payment_match_id uuid)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare r record;
begin
  for r in
    select p.id, p.match_id
      from public.payments p
      join public.matches m on m.id = p.match_id
      join public.handovers h on h.match_id = p.match_id and h.handover_type = 'collection'
     where p.status = 'held_in_escrow'
       and m.status = 'delivered'
       and h.handover_at <= now() - interval '24 hours'
       and not exists (select 1 from public.disputes d
                        where d.match_id = p.match_id and d.status in ('open', 'under_review'))
     order by h.handover_at
     limit greatest(1, least(p_limit, 1000))
       for update of p skip locked
  loop
    begin
      update public.payments set status = 'released' where id = r.id;
      perform public.write_audit('payment', r.id, 'auto_released', jsonb_build_object('by', 'system'));
      payment_id := r.id;
      payment_match_id := r.match_id;
      return next;
    exception when others then
      perform public.write_audit('payment', r.id, 'auto_release_failed', jsonb_build_object('error', sqlerrm));
    end;
  end loop;
end $$;

revoke all on function public.release_due_payments(int) from public, anon, authenticated;
grant execute on function public.release_due_payments(int) to service_role;

-- One-time tokens that let the scheduled GitHub job call the release endpoint.
-- The job holds the database URL, writes a token's hash here and sends the
-- token; the endpoint deletes it on use. No policies: service role only.
create table if not exists public.cron_tokens (
  token_hash text primary key,
  expires_at timestamptz not null default now() + interval '10 minutes'
);
alter table public.cron_tokens enable row level security;
revoke all on public.cron_tokens from anon, authenticated;
