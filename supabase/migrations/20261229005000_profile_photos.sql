-- Profile editing: an optional profile photo. Stored in the public "avatars"
-- bucket under the member's own folder; shown on their public traveller
-- profile. Members can only point avatar_url at their own folder.

alter table public.users add column if not exists avatar_url text
  check (avatar_url is null or char_length(avatar_url) <= 500);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('avatars', 'avatars', true, 2097152, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "avatars: owner upload" on storage.objects;
create policy "avatars: owner upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and public.is_active_user() and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "avatars: owner read" on storage.objects;
create policy "avatars: owner read" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "avatars: owner delete" on storage.objects;
create policy "avatars: owner delete" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

create or replace function public.users_avatar_guard()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.avatar_url is distinct from old.avatar_url and new.avatar_url is not null and not public.is_privileged_session()
     and new.avatar_url not like '%/storage/v1/object/public/avatars/' || new.id::text || '/%' then
    raise exception 'Profile photos must be uploaded to your own folder' using errcode = '42501';
  end if;
  return new;
end $$;
drop trigger if exists users_avatar_guard on public.users;
create trigger users_avatar_guard before update of avatar_url on public.users
  for each row execute function public.users_avatar_guard();

-- Public profiles also show the photo (new column at the end).
create or replace view public.public_profiles as
select
  u.id,
  trim(split_part(u.full_name, ' ', 1) ||
       coalesce(' ' || left(nullif(split_part(u.full_name, ' ', 2), ''), 1) || '.', '')) as display_name,
  u.role,
  u.country,
  (u.kyc_status = 'approved') as kyc_verified,
  r.avg_rating,
  coalesce(r.review_count, 0) as review_count,
  u.created_at as member_since,
  s.avg_rating as sender_avg_rating,
  coalesce(s.review_count, 0) as sender_review_count,
  u.avatar_url
from public.users u
left join (
  select r.reviewee_id, round(avg(r.rating)::numeric, 1) as avg_rating, count(*)::int as review_count
  from public.reviews r join public.matches m on m.id = r.match_id
  where r.hidden_at is null and m.traveler_id = r.reviewee_id group by r.reviewee_id
) r on r.reviewee_id = u.id
left join (
  select r.reviewee_id, round(avg(r.rating)::numeric, 1) as avg_rating, count(*)::int as review_count
  from public.reviews r join public.matches m on m.id = r.match_id
  where r.hidden_at is null and m.sender_id = r.reviewee_id group by r.reviewee_id
) s on s.reviewee_id = u.id
where u.account_status = 'active';

notify pgrst, 'reload schema';
