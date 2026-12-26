-- Referral codes: every member gets a personal invite link
-- (https://www.zareguzo.site/join/<code>). When someone signs up from it we
-- record who invited them. No rewards yet: rewarded_at is ready for when one
-- is launched. Codes and referrals are only written by these functions.

create table if not exists public.referral_codes (
  user_id    uuid primary key references public.users (id) on delete cascade,
  code       text not null unique check (code ~ '^[A-HJ-NP-Z2-9]{8}$'),
  created_at timestamptz not null default now()
);

create table if not exists public.referrals (
  referred_id uuid primary key references public.users (id) on delete cascade,
  referrer_id uuid not null references public.users (id) on delete cascade,
  code        text not null,
  rewarded_at timestamptz,
  created_at  timestamptz not null default now(),
  check (referred_id <> referrer_id)
);
create index if not exists referrals_referrer_idx on public.referrals (referrer_id, created_at desc);

alter table public.referral_codes enable row level security;
alter table public.referrals enable row level security;
revoke all on public.referral_codes, public.referrals from anon, authenticated;
grant select on public.referral_codes, public.referrals to authenticated;

drop policy if exists referral_codes_select on public.referral_codes;
create policy referral_codes_select on public.referral_codes for select to authenticated
  using (public.is_admin() or user_id = auth.uid());
drop policy if exists referrals_select on public.referrals;
create policy referrals_select on public.referrals for select to authenticated
  using (public.is_admin() or referrer_id = auth.uid() or referred_id = auth.uid());

-- The signed-in member's code, created on first use.
create or replace function public.my_referral_code()
returns text language plpgsql security definer set search_path = public as $$
declare
  v_uid  uuid := auth.uid();
  v_code text;
  v_abc  text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
begin
  if v_uid is null or not public.is_active_user() then
    raise exception 'Your account is not active' using errcode = '42501';
  end if;
  select code into v_code from public.referral_codes where user_id = v_uid;
  if v_code is not null then return v_code; end if;
  loop
    select string_agg(substr(v_abc, 1 + floor(random() * length(v_abc))::int, 1), '') into v_code from generate_series(1, 8);
    begin
      insert into public.referral_codes (user_id, code) values (v_uid, v_code);
      return v_code;
    exception when unique_violation then
      select code into v_code from public.referral_codes where user_id = v_uid;
      if v_code is not null then return v_code; end if;  -- created by a parallel call
    end;
  end loop;
end $$;

-- What the member sees about their invites: counts only, no names.
create or replace function public.my_referral_stats()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'joined',   count(*),
    'verified', count(*) filter (where u.kyc_status = 'approved'),
    'booked',   count(*) filter (where exists (
                  select 1 from public.matches m
                   where (m.sender_id = r.referred_id or m.traveler_id = r.referred_id)
                     and m.status not in ('pending_payment', 'cancelled')))
  )
  from public.referrals r join public.users u on u.id = r.referred_id
  where r.referrer_id = auth.uid();
$$;

-- For the public invite page: the inviter's first name, only for a valid code of an active member.
create or replace function public.referral_inviter(p_code text)
returns text language sql stable security definer set search_path = public as $$
  select split_part(trim(u.full_name), ' ', 1)
    from public.referral_codes c join public.users u on u.id = c.user_id
   where c.code = upper(trim(p_code)) and u.account_status = 'active'
   limit 1;
$$;

-- Called by the website right after a sign-up from an invite link.
create or replace function public.apply_referral(p_user uuid, p_code text)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  v_referrer uuid;
begin
  select c.user_id into v_referrer
    from public.referral_codes c join public.users u on u.id = c.user_id
   where c.code = upper(trim(p_code)) and u.account_status = 'active';
  if v_referrer is null or v_referrer = p_user then return false; end if;
  insert into public.referrals (referred_id, referrer_id, code)
  values (p_user, v_referrer, upper(trim(p_code)))
  on conflict (referred_id) do nothing;
  if found then
    perform public.write_audit('user', p_user, 'referred_by', jsonb_build_object('referrer_id', v_referrer, 'code', upper(trim(p_code))));
  end if;
  return found;
end $$;

revoke all on function public.my_referral_code(), public.my_referral_stats(), public.referral_inviter(text), public.apply_referral(uuid, text) from public;
grant execute on function public.my_referral_code(), public.my_referral_stats() to authenticated;
grant execute on function public.referral_inviter(text) to anon, authenticated;
grant execute on function public.apply_referral(uuid, text) to service_role;
notify pgrst, 'reload schema';
