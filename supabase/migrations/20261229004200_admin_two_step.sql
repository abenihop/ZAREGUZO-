-- Two-step login for admins. Admin powers in the database apply only to a
-- session that has passed the second step (an authenticator-app code), which
-- Supabase marks with aal = 'aal2' in the login token. With only a password
-- (aal1), an admin is treated as an ordinary member, so a stolen password
-- alone cannot read ID documents, bank details or payouts.
create or replace function public.session_aal()
returns text language sql stable set search_path = public as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.aal', true), ''),
    nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'aal'
  );
$$;
grant execute on function public.session_aal() to anon, authenticated, service_role;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.current_app_role() = 'admin', false) and public.session_aal() = 'aal2';
$$;
