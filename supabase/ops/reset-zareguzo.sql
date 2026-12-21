-- ⚠️ DESTRUCTIVE. Removes every Zareguzo object from the public schema (tables
-- AND their rows), the Zareguzo storage policies and auth triggers, and the
-- migration history, so the migrations can be applied cleanly.
-- Does NOT delete Supabase Auth accounts or files in storage.
-- Only run through the Database workflow with confirm = RESET.
begin;

drop trigger if exists on_auth_user_created on auth.users;
drop trigger if exists on_auth_user_updated on auth.users;

do $$
declare r record;
begin
  -- Storage policies created by 0400
  for r in select policyname from pg_policies
           where schemaname = 'storage' and tablename = 'objects'
             and policyname in ('kyc: owner upload', 'kyc: owner or admin read', 'items: owner upload', 'items: owner read',
                                'items: owner delete', 'handover: party or hub upload', 'handover: party, hub or admin read',
                                'dispute: party upload', 'dispute: party or admin read')
  loop
    execute format('drop policy if exists %I on storage.objects', r.policyname);
  end loop;

  -- Remove messages from the realtime publication if present
  if exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages') then
    alter publication supabase_realtime drop table public.messages;
  end if;
end $$;

drop view if exists public.public_profiles cascade;
drop table if exists
  public.reviews, public.email_logs, public.audit_log, public.messages, public.disputes, public.payments,
  public.handovers, public.hubs, public.match_codes, public.matches, public.items, public.trips,
  public.kyc_documents, public.users
cascade;

do $$
declare r record;
begin
  for r in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname in (
             'is_privileged_session','current_app_role','is_active_user','is_admin','is_hub_staff','is_match_party',
             'is_match_party_text','current_actor_id','platform_fee_percent','random_code6','set_updated_at','write_audit',
             'audit_row_change','handle_new_auth_user','handle_auth_user_updated','users_guard','kyc_documents_before_insert',
             'kyc_documents_after_insert','trips_guard','items_guard','matches_guard','matches_after_update','create_match',
             'get_match_codes','confirm_handover','payments_guard','payments_after_update','admin_mark_payment_held',
             'admin_release_payment','admin_refund_payment','open_dispute','resolve_dispute','mask_contact_info',
             'messages_guard','reviews_guard','admin_review_kyc','admin_set_account_status','log_admin_action',
             'get_match_contacts')
  loop
    execute format('drop function if exists %s cascade', r.sig);
  end loop;
end $$;

drop type if exists
  public.user_role, public.kyc_status, public.app_language, public.account_status, public.kyc_document_type,
  public.currency_code, public.trip_status, public.item_status, public.match_status, public.handover_type,
  public.payment_method, public.payment_status, public.dispute_status, public.hub_type, public.hub_status,
  public.audit_entity_type, public.email_status
cascade;

do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'supabase_migrations' and table_name = 'schema_migrations') then
    delete from supabase_migrations.schema_migrations where version like '2026%';
  end if;
  if exists (select 1 from information_schema.tables where table_schema = 'supabase_migrations' and table_name = 'seed_files') then
    delete from supabase_migrations.seed_files where path = 'supabase/seed.sql';
  end if;
end $$;

commit;
