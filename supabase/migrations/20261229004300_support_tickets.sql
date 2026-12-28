-- Support tickets: members ask for help (optionally about a booking) and the
-- team answers from the admin area. Everything is written through the
-- functions below; members only read their own tickets.
create table public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique default ('ZT-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6))),
  user_id uuid not null references public.users(id) on delete cascade,
  match_id uuid references public.matches(id) on delete set null,
  topic text not null check (topic in ('payment', 'handover', 'item', 'booking', 'account', 'other')),
  subject text not null check (char_length(subject) between 3 and 120),
  status text not null default 'open' check (status in ('open', 'answered', 'closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_message_at timestamptz not null default now(),
  closed_at timestamptz
);
create index support_tickets_user_idx on public.support_tickets (user_id, last_message_at desc);
create index support_tickets_status_idx on public.support_tickets (status, last_message_at);
create index support_tickets_match_idx on public.support_tickets (match_id);

create table public.support_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.support_tickets(id) on delete cascade,
  author_id uuid references public.users(id) on delete set null,
  from_team boolean not null default false,
  body text not null check (char_length(body) between 2 and 4000),
  created_at timestamptz not null default now()
);
create index support_messages_ticket_idx on public.support_messages (ticket_id, created_at);

alter table public.support_tickets enable row level security;
alter table public.support_messages enable row level security;

create policy support_tickets_read on public.support_tickets for select to authenticated
  using ((user_id = auth.uid() and public.is_active_user()) or public.is_admin());
create policy support_messages_read on public.support_messages for select to authenticated
  using (
    public.is_admin()
    or exists (select 1 from public.support_tickets t where t.id = ticket_id and t.user_id = auth.uid() and public.is_active_user())
  );

grant select on public.support_tickets, public.support_messages to authenticated;
grant all on public.support_tickets, public.support_messages to service_role;

-- A member opens a ticket (optionally about one of their bookings).
create or replace function public.support_ticket_create(p_topic text, p_subject text, p_body text, p_match_id uuid default null)
returns public.support_tickets
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  t public.support_tickets;
begin
  if v_uid is null or not public.is_active_user() then
    raise exception 'Please log in to ask for help';
  end if;
  if p_match_id is not null and not exists (
    select 1 from public.matches m where m.id = p_match_id and (m.sender_id = v_uid or m.traveler_id = v_uid)
  ) then
    raise exception 'That booking is not yours';
  end if;
  if (select count(*) from public.support_tickets where user_id = v_uid and created_at > now() - interval '24 hours') >= 5 then
    raise exception 'You have sent a lot of requests today. Please add to an existing one instead';
  end if;
  if (select count(*) from public.support_tickets where user_id = v_uid and status <> 'closed') >= 10 then
    raise exception 'You have too many open requests. Please add to an existing one instead';
  end if;

  insert into public.support_tickets (user_id, match_id, topic, subject)
  values (v_uid, p_match_id, p_topic, trim(p_subject))
  returning * into t;
  insert into public.support_messages (ticket_id, author_id, from_team, body) values (t.id, v_uid, false, trim(p_body));
  return t;
end;
$$;

-- A reply from the member (reopens the ticket) or from an admin (marks it answered).
create or replace function public.support_reply(p_ticket uuid, p_body text)
returns public.support_tickets
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  t public.support_tickets;
  v_team boolean := public.is_admin();
begin
  select * into t from public.support_tickets where id = p_ticket for update;
  if not found then raise exception 'Request not found'; end if;

  if not v_team then
    if t.user_id is distinct from v_uid or not public.is_active_user() then
      raise exception 'Request not found';
    end if;
    if t.status = 'closed' and t.closed_at < now() - interval '30 days' then
      raise exception 'This request is closed. Please open a new one';
    end if;
    if (select count(*) from public.support_messages m join public.support_tickets s on s.id = m.ticket_id
         where s.user_id = v_uid and not m.from_team and m.created_at > now() - interval '24 hours') >= 30 then
      raise exception 'Too many messages today. Please try again tomorrow';
    end if;
  end if;

  insert into public.support_messages (ticket_id, author_id, from_team, body) values (t.id, v_uid, v_team, trim(p_body));
  update public.support_tickets
     set status = case when v_team then 'answered' else 'open' end,
         closed_at = null, last_message_at = now(), updated_at = now()
   where id = t.id
  returning * into t;
  return t;
end;
$$;

-- Admins can set any status; members can close their own request.
create or replace function public.support_set_status(p_ticket uuid, p_status text)
returns public.support_tickets
language plpgsql security definer set search_path = public as $$
declare
  t public.support_tickets;
begin
  if p_status not in ('open', 'answered', 'closed') then raise exception 'Unknown status'; end if;
  select * into t from public.support_tickets where id = p_ticket for update;
  if not found then raise exception 'Request not found'; end if;
  if not public.is_admin() then
    if t.user_id is distinct from auth.uid() or not public.is_active_user() or p_status <> 'closed' then
      raise exception 'Request not found';
    end if;
  end if;
  update public.support_tickets
     set status = p_status,
         closed_at = case when p_status = 'closed' then now() else null end,
         updated_at = now()
   where id = t.id
  returning * into t;
  return t;
end;
$$;

revoke all on function public.support_ticket_create(text, text, text, uuid) from public, anon;
revoke all on function public.support_reply(uuid, text) from public, anon;
revoke all on function public.support_set_status(uuid, text) from public, anon;
grant execute on function public.support_ticket_create(text, text, text, uuid) to authenticated, service_role;
grant execute on function public.support_reply(uuid, text) to authenticated, service_role;
grant execute on function public.support_set_status(uuid, text) to authenticated, service_role;

-- Account deletion also removes the member's support requests.
create or replace function public.delete_account(p_user uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  b jsonb := public.account_deletion_blockers(p_user);
  v_files jsonb;
begin
  if not exists (select 1 from public.users where id = p_user and deleted_at is null) then
    raise exception 'Account not found or already deleted';
  end if;
  if (b ->> 'staff')::boolean then
    raise exception 'Staff accounts are closed by an administrator';
  end if;
  if (b ->> 'active_bookings')::int > 0 or (b ->> 'open_disputes')::int > 0 then
    raise exception 'Finish your bookings in progress before deleting your account';
  end if;

  select jsonb_build_object(
    'kyc', coalesce((select jsonb_agg(file_url) from public.kyc_documents where user_id = p_user and file_url is not null and deleted_at is null), '[]'::jsonb),
    'selfies', coalesce((select jsonb_agg(selfie_file_url) from public.kyc_documents where user_id = p_user and selfie_file_url is not null and selfie_deleted_at is null), '[]'::jsonb),
    'items', coalesce((select jsonb_agg(u) from public.items i, unnest(i.photo_urls) u
                        where i.sender_id = p_user and not exists (select 1 from public.matches m where m.item_id = i.id)), '[]'::jsonb)
  ) into v_files;

  update public.trips set status = 'cancelled' where traveler_id = p_user and status = 'open';
  update public.items set status = 'cancelled', photo_urls = '{}'
   where sender_id = p_user and status = 'open' and not exists (select 1 from public.matches m where m.item_id = items.id);
  delete from public.kyc_documents where user_id = p_user;
  delete from public.route_alerts where user_id = p_user;
  delete from public.payout_details where user_id = p_user;
  delete from public.referral_codes where user_id = p_user;
  delete from public.chat_email_log where recipient_id = p_user;
  delete from public.match_recipients r using public.matches m where m.id = r.match_id and m.sender_id = p_user;
  delete from public.saved_recipients where user_id = p_user;
  delete from public.traveller_follows where follower_id = p_user or traveller_id = p_user;
  delete from public.support_tickets where user_id = p_user;

  update public.users set
    email = 'deleted+' || p_user::text || '@deleted.zareguzo.site',
    phone = null,
    full_name = 'Deleted member',
    country = null,
    visa_status_confirmed = false,
    route_document_valid_confirmed = false,
    kyc_status = 'not_submitted',
    kyc_rejection_reason = null,
    account_status = 'suspended',
    status_reason = 'Account deleted by the member',
    deleted_at = now()
  where id = p_user;

  perform public.write_audit('user', p_user, 'account_deleted', jsonb_build_object('by', 'member'));
  return v_files;
end;
$$;
