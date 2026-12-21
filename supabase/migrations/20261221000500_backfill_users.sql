-- Zareguzo — 0500 · Create profile rows for any Auth accounts that existed
-- before the sign-up trigger was installed. Safe to run repeatedly.
insert into public.users (id, email, full_name, role, preferred_language, email_verified, last_login_at)
select
  a.id,
  lower(a.email),
  coalesce(nullif(trim(a.raw_user_meta_data ->> 'full_name'), ''), split_part(a.email, '@', 1)),
  case when a.raw_user_meta_data ->> 'role' in ('traveler', 'sender')
       then (a.raw_user_meta_data ->> 'role')::public.user_role else 'sender' end,
  case when a.raw_user_meta_data ->> 'preferred_language' = 'am' then 'am'::public.app_language else 'en' end,
  a.email_confirmed_at is not null,
  a.last_sign_in_at
from auth.users a
where a.email is not null
on conflict do nothing;
