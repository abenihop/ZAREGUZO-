-- Senders must have an approved ID check before they can post an item or be part
-- of a booking. Travellers were already required to be approved before matching.
-- Existing items stay; they just can't be booked until their sender is approved.

create or replace function public.current_user_kyc_approved()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.users where id = (select auth.uid()) and kyc_status = 'approved');
$$;
revoke all on function public.current_user_kyc_approved() from public;
grant execute on function public.current_user_kyc_approved() to authenticated;

drop policy if exists items_insert_own on public.items;
create policy items_insert_own on public.items for insert to authenticated
  with check (
    public.is_active_user()
    and sender_id = (select auth.uid())
    and public.current_app_role() = 'sender'
    and public.current_user_kyc_approved()
  );

create or replace function public.matches_require_sender_kyc()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if not exists (select 1 from public.users where id = new.sender_id and kyc_status = 'approved') then
    raise exception 'The sender has not completed ID verification yet' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists matches_require_sender_kyc on public.matches;
create trigger matches_require_sender_kyc
  before insert on public.matches
  for each row execute function public.matches_require_sender_kyc();
