-- Optional short notes on posts: senders write one for their traveller,
-- travellers one for senders. Notes are seen before any payment, so phone
-- numbers and emails are always masked in them (contact details are only
-- shared through a paid booking).
alter table public.items add column if not exists sender_note text null;
alter table public.trips add column if not exists traveller_note text null;

alter table public.items drop constraint if exists items_sender_note_length;
alter table public.items add constraint items_sender_note_length check (char_length(sender_note) <= 300);
alter table public.trips drop constraint if exists trips_traveller_note_length;
alter table public.trips add constraint trips_traveller_note_length check (char_length(traveller_note) <= 300);

create or replace function public.post_note_clean(p_note text)
returns text language sql immutable set search_path = public as $$
  select case
    when nullif(btrim(coalesce(p_note, '')), '') is null then null
    else (public.mask_contact_info(btrim(p_note))).masked_body
  end;
$$;

create or replace function public.items_note_guard()
returns trigger language plpgsql set search_path = public as $$
begin
  new.sender_note := public.post_note_clean(new.sender_note);
  return new;
end $$;

create or replace function public.trips_note_guard()
returns trigger language plpgsql set search_path = public as $$
begin
  new.traveller_note := public.post_note_clean(new.traveller_note);
  return new;
end $$;

drop trigger if exists items_note_guard on public.items;
create trigger items_note_guard before insert or update of sender_note on public.items
  for each row execute function public.items_note_guard();
drop trigger if exists trips_note_guard on public.trips;
create trigger trips_note_guard before insert or update of traveller_note on public.trips
  for each row execute function public.trips_note_guard();
