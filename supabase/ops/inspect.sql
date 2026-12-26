-- Read-only overview of what Zareguzo objects exist. Prints no personal data.
\pset footer off
\echo '== Migration history'
select to_regclass('supabase_migrations.schema_migrations') is not null as has_history \gset
\if :has_history
select coalesce(string_agg(version, ', ' order by version), '(empty)') as applied_versions from supabase_migrations.schema_migrations;
\else
\echo '(no migration history table)'
\endif

\echo '== Enum types in public'
select string_agg(typname, ', ' order by typname) as types from pg_type t join pg_namespace n on n.oid = t.typnamespace
where n.nspname = 'public' and t.typtype = 'e';

\echo '== Tables in public (approx. rows)'
select c.relname as table, c.reltuples::bigint as approx_rows, c.relrowsecurity as rls
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r' order by 1;

\echo '== Views / functions / policies'
select
  (select count(*) from pg_views where schemaname = 'public') as views,
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public') as functions,
  (select count(*) from pg_policies where schemaname = 'public') as public_policies,
  (select count(*) from pg_policies where schemaname = 'storage' and tablename = 'objects') as storage_policies,
  (select count(*) from pg_trigger where tgrelid = 'auth.users'::regclass and not tgisinternal) as auth_user_triggers;

\echo '== Storage buckets'
select id, public from storage.buckets order by id;

\echo '== Accounts'
select (select count(*) from auth.users) as auth_users,
       (select count(*) from information_schema.tables where table_schema = 'public' and table_name = 'users') as public_users_table;

\echo '== Sign-ups (counts only, no addresses)'
select count(*) as total,
       count(*) filter (where email_confirmed_at is not null) as confirmed,
       count(*) filter (where email_confirmed_at is null) as unconfirmed,
       count(*) filter (where email_confirmed_at is null and confirmation_sent_at is not null) as unconfirmed_link_sent
from auth.users;

\echo '== Realtime tables'
select schemaname, tablename from pg_publication_tables where pubname = 'supabase_realtime' order by 1, 2;

\echo '== Live chat subscriptions right now (no ids)'
select entity::text, claims ->> 'role' as role, count(*) from realtime.subscription group by 1, 2;

\echo '== Travellers with open trips (id prefix, role, checks, public profile)'
select left(u.id::text, 8) as id, u.role, u.kyc_status, u.account_status,
       public.traveller_profile(u.id) is not null as profile_ok
  from public.users u
 where u.id in (select traveler_id from public.trips where status = 'open' and flight_date >= current_date);

\echo '== Blog articles'
select slug, status, published_at, published_at <= now() as visible_now, title_am is not null as has_amharic, updated_at
  from public.blog_posts order by updated_at desc limit 20;

\echo '== Blog changes in the audit log'
select action, created_at from public.audit_log where entity_type = 'blog_post' order by created_at desc limit 10;
\echo '== Blog image uploads'
select count(*) as images, max(created_at) as latest from storage.objects where bucket_id = 'blog-images';

\echo '== Payment details (labels only)'
select sort_order, coalesce(currency::text, 'ANY') as currency, method, active, label from public.payment_accounts order by sort_order;

\echo '== Emails sent through Resend, last 14 days (no addresses)'
select template, status, count(*) as n, max(created_at) as latest, left(max(coalesce(error, '')), 160) as sample_error
from public.email_logs
where created_at > now() - interval '14 days'
group by template, status
order by template, status;
