-- Business enquiries from the For Business page. Written by the server with
-- the service role (spam checks there); admins read and handle them.
alter type public.audit_entity_type add value if not exists 'business_enquiry';

create table if not exists public.business_enquiries (
  id uuid primary key default gen_random_uuid(),
  company text not null check (char_length(btrim(company)) between 2 and 120),
  contact_name text not null check (char_length(btrim(contact_name)) between 2 and 100),
  email text not null check (char_length(email) <= 200 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone text check (phone is null or char_length(phone) <= 30),
  country text check (country is null or char_length(country) <= 60),
  routes text check (routes is null or char_length(routes) <= 300),
  frequency text check (frequency is null or frequency in ('one_off', 'monthly', 'weekly', 'daily')),
  items text check (items is null or char_length(items) <= 300),
  message text check (message is null or char_length(message) <= 3000),
  status text not null default 'new' check (status in ('new', 'contacted', 'closed')),
  admin_notes text check (admin_notes is null or char_length(admin_notes) <= 3000),
  handled_by uuid references public.users (id) on delete set null,
  handled_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists business_enquiries_created on public.business_enquiries (created_at desc);
create index if not exists business_enquiries_email on public.business_enquiries (lower(email), created_at desc);

alter table public.business_enquiries enable row level security;
grant select, update on public.business_enquiries to authenticated;
grant all on public.business_enquiries to service_role;

create policy business_enquiries_admin_select on public.business_enquiries for select to authenticated
  using (public.is_admin() and public.is_active_user());
create policy business_enquiries_admin_update on public.business_enquiries for update to authenticated
  using (public.is_admin() and public.is_active_user()) with check (public.is_admin() and public.is_active_user());

-- Admins may only change the handling fields; who and when are stamped.
create or replace function public.business_enquiries_guard()
returns trigger language plpgsql set search_path = public as $$
begin
  if public.is_privileged_session() then return new; end if;
  if (new.company, new.contact_name, new.email, new.phone, new.country, new.routes, new.frequency, new.items, new.message, new.created_at)
     is distinct from
     (old.company, old.contact_name, old.email, old.phone, old.country, old.routes, old.frequency, old.items, old.message, old.created_at) then
    raise exception 'Enquiry details cannot be edited' using errcode = '42501';
  end if;
  if new.status is distinct from old.status or new.admin_notes is distinct from old.admin_notes then
    new.handled_by := public.current_actor_id();
    new.handled_at := now();
  end if;
  return new;
end $$;
drop trigger if exists business_enquiries_guard on public.business_enquiries;
create trigger business_enquiries_guard before update on public.business_enquiries
  for each row execute function public.business_enquiries_guard();

create or replace function public.business_enquiries_audit()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status or new.admin_notes is distinct from old.admin_notes then
    perform public.write_audit('business_enquiry', new.id, 'enquiry_updated', jsonb_build_object('status', new.status));
  end if;
  return null;
end $$;
drop trigger if exists business_enquiries_audit on public.business_enquiries;
create trigger business_enquiries_audit after update on public.business_enquiries
  for each row execute function public.business_enquiries_audit();

-- Service role: drop enquiries closed more than 2 years ago.
create or replace function public.purge_old_enquiries()
returns integer language sql security definer set search_path = public as $$
  with gone as (delete from public.business_enquiries where created_at < now() - interval '2 years' returning 1)
  select count(*)::int from gone;
$$;
revoke all on function public.purge_old_enquiries() from public, anon, authenticated;
grant execute on function public.purge_old_enquiries() to service_role;
