-- Text message reminders (SMS or WhatsApp). Off unless the member turns
-- them on, with the time they agreed. A provider account is connected
-- later; until then messages are logged as skipped. The log keeps only
-- a masked phone number.
alter table public.users
  add column if not exists text_reminders text not null default 'off',
  add column if not exists text_consent_at timestamptz;
alter table public.users drop constraint if exists users_text_reminders_check;
alter table public.users add constraint users_text_reminders_check check (text_reminders in ('off', 'sms', 'whatsapp'));

create or replace function public.users_text_consent()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.text_reminders <> 'off' and (tg_op = 'INSERT' or new.text_reminders is distinct from old.text_reminders) then
    new.text_consent_at := now();
  elsif new.text_reminders = 'off' then
    new.text_consent_at := null;
  end if;
  return new;
end $$;

drop trigger if exists users_text_consent on public.users;
create trigger users_text_consent before insert or update of text_reminders on public.users
  for each row execute function public.users_text_consent();

create table if not exists public.text_logs (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid references public.users(id) on delete set null,
  to_masked   text,
  channel     text not null check (channel in ('sms', 'whatsapp')),
  template    text not null,
  provider    text,
  provider_id text,
  status      text not null check (status in ('sent', 'failed', 'skipped')),
  error       text,
  created_at  timestamptz not null default now()
);
create index if not exists text_logs_created_idx on public.text_logs (created_at desc);
alter table public.text_logs enable row level security;
grant select on public.text_logs to authenticated;
drop policy if exists text_logs_admin_select on public.text_logs;
create policy text_logs_admin_select on public.text_logs for select to authenticated using (public.is_admin());

-- A member who replies STOP (handled by the provider webhook) is switched off.
create or replace function public.text_reminders_stop(p_phone text)
returns integer language plpgsql security definer set search_path = public as $$
declare v_count integer;
begin
  update public.users set text_reminders = 'off'
   where regexp_replace(coalesce(phone, ''), '[^0-9]', '', 'g') = regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g')
     and coalesce(phone, '') <> '' and text_reminders <> 'off';
  get diagnostics v_count = row_count;
  return v_count;
end $$;
revoke all on function public.text_reminders_stop(text) from public, anon, authenticated;

grant all on public.text_logs to service_role;
grant execute on function public.text_reminders_stop(text) to service_role;
