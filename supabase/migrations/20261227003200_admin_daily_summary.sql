-- Admins get a daily summary email; each admin can turn it off.
alter table public.users add column if not exists email_admin_summary boolean not null default true;
