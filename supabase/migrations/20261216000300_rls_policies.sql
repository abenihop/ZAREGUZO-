-- ════════════════════════════════════════════════════════════════════
-- Zareguzo — 0300 · Grants and Row Level Security
-- Every policy for signed-in users requires an ACTIVE account
-- (account_status = 'active'), so suspended/banned users see nothing.
-- The service role bypasses RLS (server-only code).
-- ════════════════════════════════════════════════════════════════════

-- ── Grants (least privilege; RLS then filters rows) ────────────────
revoke all on all tables    in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables    in schema public to service_role;
grant all on all functions in schema public to service_role;
grant all on all sequences in schema public to service_role;

-- Public (logged-out) reads
grant select on public.trips, public.hubs, public.reviews, public.public_profiles to anon;

-- Signed-in users
grant select                 on public.users          to authenticated;
grant update                 on public.users          to authenticated;
grant select, insert, update on public.kyc_documents  to authenticated;
grant select, insert, update on public.trips          to authenticated;
grant select, insert, update on public.items          to authenticated;
grant select, update         on public.matches        to authenticated;
grant select                 on public.handovers      to authenticated;
grant select, update         on public.payments       to authenticated;
grant select                 on public.disputes       to authenticated;
grant select, insert, update on public.hubs           to authenticated;
grant select, insert, update on public.messages       to authenticated;
grant select                 on public.audit_log      to authenticated;
grant select                 on public.email_logs     to authenticated;
grant select, insert         on public.reviews        to authenticated;
grant select                 on public.public_profiles to authenticated;
-- match_codes: no direct access at all; read through get_match_codes().

-- Helper functions used inside policies must be executable by the caller.
grant execute on function
  public.is_privileged_session(), public.current_app_role(), public.is_active_user(),
  public.is_admin(), public.is_hub_staff(), public.is_match_party(uuid), public.is_match_party_text(text),
  public.current_actor_id()
to anon, authenticated;

-- Business RPCs (each checks the caller itself)
grant execute on function
  public.create_match(uuid, uuid, numeric),
  public.get_match_codes(uuid),
  public.get_match_contacts(uuid),
  public.confirm_handover(uuid, public.handover_type, text, uuid, text, text, text),
  public.open_dispute(uuid, text, text[]),
  public.resolve_dispute(uuid, public.dispute_status, text),
  public.admin_mark_payment_held(uuid, public.payment_method, text),
  public.admin_release_payment(uuid),
  public.admin_refund_payment(uuid, text),
  public.admin_review_kyc(uuid, public.kyc_status, text),
  public.admin_set_account_status(uuid, public.account_status, text),
  public.mask_contact_info(text)
to authenticated;
-- log_admin_action / write_audit: service role only (granted above).

-- ── Enable RLS everywhere ───────────────────────────────────────────
alter table public.users          enable row level security;
alter table public.kyc_documents  enable row level security;
alter table public.trips          enable row level security;
alter table public.items          enable row level security;
alter table public.matches        enable row level security;
alter table public.match_codes    enable row level security;
alter table public.handovers      enable row level security;
alter table public.payments       enable row level security;
alter table public.disputes       enable row level security;
alter table public.hubs           enable row level security;
alter table public.messages       enable row level security;
alter table public.audit_log      enable row level security;
alter table public.email_logs     enable row level security;
alter table public.reviews        enable row level security;

-- ── users ───────────────────────────────────────────────────────────
create policy users_select_self_or_admin on public.users for select to authenticated
  using (public.is_active_user() and (id = (select auth.uid()) or public.is_admin()));
create policy users_update_self_or_admin on public.users for update to authenticated
  using (public.is_active_user() and (id = (select auth.uid()) or public.is_admin()))
  with check (public.is_active_user() and (id = (select auth.uid()) or public.is_admin()));
-- No insert (created by the auth trigger) and no delete (via Auth admin API).

-- ── kyc_documents (admins only review; hub staff do NOT see ID documents) ──
create policy kyc_select_own_or_admin on public.kyc_documents for select to authenticated
  using (public.is_active_user() and (user_id = (select auth.uid()) or public.is_admin()));
create policy kyc_insert_own on public.kyc_documents for insert to authenticated
  with check (public.is_active_user() and user_id = (select auth.uid()));
create policy kyc_update_admin on public.kyc_documents for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ── trips ───────────────────────────────────────────────────────────
create policy trips_public_open on public.trips for select to anon
  using (status = 'open' and flight_date >= current_date);
create policy trips_select on public.trips for select to authenticated
  using (
    (status = 'open' and flight_date >= current_date)
    or (public.is_active_user() and (
         traveler_id = (select auth.uid())
      or public.is_admin()
      or public.is_hub_staff()
      or exists (select 1 from public.matches m where m.trip_id = trips.id and m.sender_id = (select auth.uid()))
    ))
  );
-- Users post their own trips; hub staff and admins cannot create trips for users.
create policy trips_insert_own on public.trips for insert to authenticated
  with check (public.is_active_user() and traveler_id = (select auth.uid()) and public.current_app_role() = 'traveler');
create policy trips_update_own_or_admin on public.trips for update to authenticated
  using (public.is_active_user() and (traveler_id = (select auth.uid()) or public.is_admin()))
  with check (public.is_active_user() and (traveler_id = (select auth.uid()) or public.is_admin()));

-- ── items ───────────────────────────────────────────────────────────
create policy items_select on public.items for select to authenticated
  using (public.is_active_user() and (
       sender_id = (select auth.uid())
    or public.is_admin()
    or (status = 'open' and public.current_app_role() = 'traveler')
    or (public.is_hub_staff() and status in ('matched', 'in_transit', 'delivered', 'disputed'))
    or exists (select 1 from public.matches m where m.item_id = items.id and m.traveler_id = (select auth.uid()))
  ));
create policy items_insert_own on public.items for insert to authenticated
  with check (public.is_active_user() and sender_id = (select auth.uid()) and public.current_app_role() = 'sender');
create policy items_update_own_or_admin on public.items for update to authenticated
  using (public.is_active_user() and (sender_id = (select auth.uid()) or public.is_admin()))
  with check (public.is_active_user() and (sender_id = (select auth.uid()) or public.is_admin()));

-- ── matches (created only through create_match()) ──────────────────
create policy matches_select on public.matches for select to authenticated
  using (public.is_active_user() and (
       (select auth.uid()) in (sender_id, traveler_id)
    or public.is_admin()
    or (public.is_hub_staff() and status in ('paid_escrow', 'handed_to_traveler', 'in_transit', 'delivered', 'disputed'))
  ));
create policy matches_update_party_or_admin on public.matches for update to authenticated
  using (public.is_active_user() and ((select auth.uid()) in (sender_id, traveler_id) or public.is_admin()))
  with check (public.is_active_user() and ((select auth.uid()) in (sender_id, traveler_id) or public.is_admin()));

-- match_codes: RLS on, no policies → no direct client access.

-- ── handovers (created only through confirm_handover()) ────────────
create policy handovers_select on public.handovers for select to authenticated
  using (public.is_active_user() and (
       public.is_match_party(match_id)
    or public.is_admin()
    or (public.is_hub_staff() and (hub_id is null or exists (
          select 1 from public.hubs h where h.id = handovers.hub_id and (select auth.uid()) = any (h.staff_user_ids))))
  ));

-- ── payments ────────────────────────────────────────────────────────
create policy payments_select on public.payments for select to authenticated
  using (public.is_active_user() and ((select auth.uid()) in (payer_id, payee_id) or public.is_admin()));
create policy payments_update_payer_method on public.payments for update to authenticated
  using (public.is_active_user() and (payer_id = (select auth.uid()) or public.is_admin()))
  with check (public.is_active_user() and (payer_id = (select auth.uid()) or public.is_admin()));

-- ── disputes (opened/resolved only through RPCs) ───────────────────
create policy disputes_select on public.disputes for select to authenticated
  using (public.is_active_user() and (public.is_match_party(match_id) or public.is_admin()));

-- ── hubs ────────────────────────────────────────────────────────────
create policy hubs_public_active on public.hubs for select to anon
  using (status = 'active');
create policy hubs_select on public.hubs for select to authenticated
  using (status = 'active' or public.is_admin());
create policy hubs_admin_insert on public.hubs for insert to authenticated
  with check (public.is_admin());
create policy hubs_admin_update on public.hubs for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ── messages ────────────────────────────────────────────────────────
create policy messages_select on public.messages for select to authenticated
  using (public.is_active_user() and (public.is_match_party(match_id) or public.is_admin()));
create policy messages_insert_party on public.messages for insert to authenticated
  with check (public.is_active_user() and sender_id = (select auth.uid()) and public.is_match_party(match_id));
create policy messages_update_party on public.messages for update to authenticated
  using (public.is_active_user() and public.is_match_party(match_id))
  with check (public.is_active_user() and public.is_match_party(match_id));

-- ── audit_log / email_logs (admin read-only; written by the system) ─
create policy audit_admin_select on public.audit_log for select to authenticated
  using (public.is_admin());
create policy email_logs_admin_select on public.email_logs for select to authenticated
  using (public.is_admin());

-- ── reviews (public read) ───────────────────────────────────────────
create policy reviews_public_select on public.reviews for select to anon, authenticated
  using (true);
create policy reviews_insert_party on public.reviews for insert to authenticated
  with check (public.is_active_user() and reviewer_id = (select auth.uid()) and public.is_match_party(match_id));

-- ── Realtime for chat (Supabase only; skipped elsewhere) ────────────
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.messages;
  end if;
end $$;
