-- "Send again": a sender can name who collects a parcel while posting the
-- item. It is copied onto the booking (match_recipients) when the item is
-- booked. Private to the sender; only reached through the functions below.

create table if not exists public.item_recipients (
  item_id uuid primary key references public.items (id) on delete cascade,
  full_name text not null check (char_length(btrim(full_name)) between 2 and 100),
  phone text not null check (char_length(btrim(phone)) between 6 and 30),
  email text check (email is null or (char_length(email) <= 200 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$')),
  created_at timestamptz not null default now()
);
alter table public.item_recipients enable row level security;
revoke all on public.item_recipients from anon, authenticated;
grant all on public.item_recipients to service_role;

create or replace function public.set_item_recipient(p_item uuid, p_name text, p_phone text, p_email text default null, p_save boolean default false)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  it public.items;
  v_email text := nullif(lower(btrim(coalesce(p_email, ''))), '');
begin
  if auth.uid() is null or not public.is_active_user() then
    raise exception 'Please log in' using errcode = '42501';
  end if;
  select * into it from public.items where id = p_item;
  if it.id is null or it.sender_id <> auth.uid() then
    raise exception 'Only the sender can name the recipient' using errcode = '42501';
  end if;
  if it.status <> 'open' then
    raise exception 'This item can no longer be changed';
  end if;
  insert into public.item_recipients (item_id, full_name, phone, email)
  values (p_item, btrim(p_name), btrim(p_phone), v_email)
  on conflict (item_id) do update set full_name = excluded.full_name, phone = excluded.phone, email = excluded.email;
  if p_save then
    insert into public.saved_recipients (user_id, full_name, phone, email)
    values (auth.uid(), btrim(p_name), btrim(p_phone), v_email)
    on conflict (user_id, lower(full_name), phone) do update set email = coalesce(excluded.email, saved_recipients.email), last_used_at = now();
  end if;
end;
$$;
revoke all on function public.set_item_recipient(uuid, text, text, text, boolean) from public, anon;
grant execute on function public.set_item_recipient(uuid, text, text, text, boolean) to authenticated;

-- When the item is booked, the booking starts with that recipient.
create or replace function public.matches_copy_item_recipient()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.match_recipients (match_id, full_name, phone, email)
  select new.id, r.full_name, r.phone, r.email from public.item_recipients r where r.item_id = new.item_id
  on conflict (match_id) do nothing;
  return new;
end;
$$;
revoke all on function public.matches_copy_item_recipient() from public, anon, authenticated;
drop trigger if exists matches_copy_item_recipient on public.matches;
create trigger matches_copy_item_recipient after insert on public.matches
  for each row execute function public.matches_copy_item_recipient();
