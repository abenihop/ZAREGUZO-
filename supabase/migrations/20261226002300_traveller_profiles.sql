-- Public traveller profiles (/travellers/<id>): first name and initial,
-- verification, member since, deliveries and trips completed, star rating,
-- review comments and upcoming trips. Only for active, ID-verified travellers.
-- Review comments become public, so admins can hide one (with a reason);
-- hidden reviews drop out of the profile and the rating everywhere.

alter table public.reviews
  add column if not exists hidden_at     timestamptz,
  add column if not exists hidden_by     uuid references public.users (id) on delete set null,
  add column if not exists hidden_reason text check (char_length(hidden_reason) <= 300);

drop policy if exists reviews_public_select on public.reviews;
create policy reviews_public_select on public.reviews for select to anon, authenticated
  using (hidden_at is null or public.is_admin() or reviewer_id = (select auth.uid()) or reviewee_id = (select auth.uid()));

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
  u.created_at as member_since
from public.users u
left join (
  select reviewee_id, round(avg(rating)::numeric, 1) as avg_rating, count(*)::int as review_count
  from public.reviews where hidden_at is null group by reviewee_id
) r on r.reviewee_id = u.id
where u.account_status = 'active';

create or replace function public.short_name(p_full text)
returns text language sql immutable as $$
  select trim(split_part(trim(p_full), ' ', 1) ||
         coalesce(' ' || left(nullif(split_part(trim(p_full), ' ', 2), ''), 1) || '.', ''));
$$;

create or replace function public.traveller_profile(p_id uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', u.id,
    'display_name', public.short_name(u.full_name),
    'country', u.country,
    'member_since', u.created_at,
    'deliveries_completed', (select count(*) from public.matches m where m.traveler_id = u.id and m.status = 'delivered'),
    'trips_completed', (select count(distinct m.trip_id) from public.matches m where m.traveler_id = u.id and m.status = 'delivered'),
    'avg_rating', (select round(avg(r.rating)::numeric, 1) from public.reviews r where r.reviewee_id = u.id and r.hidden_at is null),
    'review_count', (select count(*) from public.reviews r where r.reviewee_id = u.id and r.hidden_at is null),
    'rating_breakdown', (select coalesce(jsonb_object_agg(s.n, coalesce(c.cnt, 0)), '{}'::jsonb)
                           from generate_series(1, 5) s(n)
                           left join (select rating, count(*) cnt from public.reviews
                                       where reviewee_id = u.id and hidden_at is null group by rating) c on c.rating = s.n),
    'reviews', coalesce((
      select jsonb_agg(x order by x ->> 'created_at' desc) from (
        select jsonb_build_object(
          'id', r.id, 'rating', r.rating, 'comment', nullif(trim(r.comment), ''), 'created_at', r.created_at,
          'reviewer', public.short_name(ru.full_name),
          'from', t.departure_city, 'to', t.destination_city) as x
          from public.reviews r
          join public.users ru on ru.id = r.reviewer_id
          join public.matches m on m.id = r.match_id
          join public.trips t on t.id = m.trip_id
         where r.reviewee_id = u.id and r.hidden_at is null and m.traveler_id = u.id
         order by r.created_at desc
         limit 30) q), '[]'::jsonb),
    'upcoming', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', t.id, 'from', t.departure_city, 'to', t.destination_city, 'flight_date', t.flight_date,
               'remaining_kg', t.remaining_kg, 'price_per_kg', t.price_per_kg, 'currency', t.currency)
             order by t.flight_date)
        from public.trips t
       where t.traveler_id = u.id and t.status = 'open' and t.flight_date >= current_date and t.remaining_kg > 0), '[]'::jsonb)
  )
  from public.users u
  where u.id = p_id and u.role = 'traveler' and u.account_status = 'active' and u.kyc_status = 'approved';
$$;

create or replace function public.admin_set_review_hidden(p_review uuid, p_hidden boolean, p_reason text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_row public.reviews;
begin
  if not public.is_admin() then
    raise exception 'Only admins can hide reviews' using errcode = '42501';
  end if;
  if p_hidden and coalesce(trim(p_reason), '') = '' then
    raise exception 'Give a reason for hiding this review' using errcode = '22023';
  end if;
  update public.reviews
     set hidden_at = case when p_hidden then now() end,
         hidden_by = case when p_hidden then auth.uid() end,
         hidden_reason = case when p_hidden then left(trim(p_reason), 300) end
   where id = p_review
  returning * into v_row;
  if v_row.id is null then
    raise exception 'Review not found' using errcode = 'P0002';
  end if;
  perform public.write_audit('user', v_row.reviewee_id, case when p_hidden then 'review_hidden' else 'review_shown' end,
    jsonb_build_object('review_id', p_review, 'reason', p_reason, 'rating', v_row.rating));
end $$;

revoke all on function public.traveller_profile(uuid), public.admin_set_review_hidden(uuid, boolean, text) from public;
grant execute on function public.traveller_profile(uuid) to anon, authenticated;
grant execute on function public.admin_set_review_hidden(uuid, boolean, text) to authenticated;
notify pgrst, 'reload schema';
