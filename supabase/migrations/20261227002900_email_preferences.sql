-- Email settings: members can turn off optional emails. Account, booking,
-- payment, handover and ID-check emails are always sent. Product news is
-- opt-in (UK PECR), off by default, with the time consent was given.
alter table public.users
  add column if not exists email_route_alerts   boolean not null default true,
  add column if not exists email_chat_reminders boolean not null default true,
  add column if not exists email_news           boolean not null default false,
  add column if not exists email_news_consent_at timestamptz;

create or replace function public.users_email_news_consent()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.email_news and not coalesce(old.email_news, false) then
    new.email_news_consent_at := now();
  elsif not new.email_news then
    new.email_news_consent_at := null;
  end if;
  return new;
end $$;

drop trigger if exists users_email_news_consent on public.users;
create trigger users_email_news_consent before update of email_news on public.users
  for each row execute function public.users_email_news_consent();
