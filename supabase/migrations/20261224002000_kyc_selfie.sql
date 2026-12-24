-- ID checks now need an ID document AND a selfie. Reviewers (admins and hub
-- staff) compare the two by eye; no face-recognition service is used.
--  * New submissions must include a selfie (enforced in the insert trigger,
--    so rows submitted before this change stay valid and can be reviewed or
--    rejected).
--  * Three reviewer checks are stored on the document; approval needs all of
--    them (the expiry check is skipped for Fayda).
--  * Selfies live in the private kyc-selfies bucket, read through short-lived
--    signed links only, and are deleted by the daily job 30 days after upload.

alter table public.kyc_documents
  add column if not exists selfie_file_url      text check (selfie_file_url is null or char_length(selfie_file_url) <= 300),
  add column if not exists selfie_uploaded_at   timestamptz,
  add column if not exists selfie_delete_after  date,
  add column if not exists selfie_deleted_at    timestamptz,
  add column if not exists name_match_confirmed boolean not null default false,
  add column if not exists expiry_checked       boolean not null default false,
  add column if not exists face_match_confirmed boolean not null default false,
  add column if not exists review_notes         text check (review_notes is null or char_length(review_notes) <= 1000);

create index if not exists kyc_selfie_purge_idx on public.kyc_documents (selfie_delete_after)
  where selfie_deleted_at is null and selfie_file_url is not null;

-- ── Insert rules ─────────────────────────────────────────────────────
create or replace function public.kyc_documents_before_insert()
returns trigger language plpgsql set search_path = public as $$
begin
  if not public.is_privileged_session() then
    new.user_id     := auth.uid();
    new.uploaded_at := now();
    new.reviewed_at := null;
    new.deleted_at  := null;
    new.selfie_deleted_at    := null;
    new.name_match_confirmed := false;
    new.expiry_checked       := false;
    new.face_match_confirmed := false;
    new.review_notes         := null;
    if coalesce(new.file_url, '') = '' or split_part(new.file_url, '/', 1) <> auth.uid()::text then
      raise exception 'Upload your ID document first' using errcode = '22023';
    end if;
    if coalesce(new.selfie_file_url, '') = '' or split_part(new.selfie_file_url, '/', 1) <> auth.uid()::text then
      raise exception 'A selfie is required' using errcode = '22023';
    end if;
  end if;
  new.document_number := trim(new.document_number);
  if new.document_type = 'fayda' then
    new.document_number := regexp_replace(new.document_number, '[\s-]', '', 'g');
    new.expiry_date := null;
  end if;
  new.delete_after := (new.uploaded_at at time zone 'utc')::date + 30;
  if new.selfie_file_url is not null then
    new.selfie_uploaded_at  := coalesce(new.selfie_uploaded_at, new.uploaded_at);
    new.selfie_delete_after := (new.selfie_uploaded_at at time zone 'utc')::date + 30;
  end if;
  return new;
end $$;

-- ── Who can see ID checks: the owner, admins and hub staff ──────────
drop policy if exists kyc_select_own_or_admin on public.kyc_documents;
drop policy if exists kyc_select_own_or_reviewer on public.kyc_documents;
create policy kyc_select_own_or_reviewer on public.kyc_documents for select to authenticated
  using (public.is_active_user() and (user_id = (select auth.uid()) or public.is_admin() or public.is_hub_staff()));
-- Reviewer changes go through the functions below only.
drop policy if exists kyc_update_admin on public.kyc_documents;
revoke update on public.kyc_documents from authenticated;

create or replace function public.is_kyc_reviewer()
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin() or public.is_hub_staff();
$$;
revoke all on function public.is_kyc_reviewer() from public, anon;
grant execute on function public.is_kyc_reviewer() to authenticated;

-- ── Reviewer checks (each tick is audited) ──────────────────────────
create or replace function public.kyc_set_check(p_document_id uuid, p_check text, p_value boolean)
returns public.kyc_documents language plpgsql security definer set search_path = public as $$
declare v_row public.kyc_documents;
begin
  if not public.is_kyc_reviewer() then raise exception 'Reviewers only' using errcode = '42501'; end if;
  if p_check not in ('name_match_confirmed', 'expiry_checked', 'face_match_confirmed') then
    raise exception 'Unknown check' using errcode = '22023';
  end if;
  update public.kyc_documents set
    name_match_confirmed = case when p_check = 'name_match_confirmed' then coalesce(p_value, false) else name_match_confirmed end,
    expiry_checked       = case when p_check = 'expiry_checked'       then coalesce(p_value, false) else expiry_checked end,
    face_match_confirmed = case when p_check = 'face_match_confirmed' then coalesce(p_value, false) else face_match_confirmed end
  where id = p_document_id
  returning * into v_row;
  if v_row.id is null then raise exception 'Document not found' using errcode = 'P0002'; end if;
  perform public.write_audit('kyc_document', v_row.id, 'kyc_check_' || case when p_value then 'ticked' else 'unticked' end,
                             jsonb_build_object('check', p_check, 'user_id', v_row.user_id));
  return v_row;
end $$;

create or replace function public.kyc_set_review_notes(p_document_id uuid, p_notes text)
returns void language plpgsql security definer set search_path = public as $$
declare v_user uuid;
begin
  if not public.is_kyc_reviewer() then raise exception 'Reviewers only' using errcode = '42501'; end if;
  update public.kyc_documents set review_notes = nullif(left(trim(coalesce(p_notes, '')), 1000), '')
   where id = p_document_id returning user_id into v_user;
  if v_user is null then raise exception 'Document not found' using errcode = 'P0002'; end if;
  perform public.write_audit('kyc_document', p_document_id, 'kyc_notes_updated', jsonb_build_object('user_id', v_user));
end $$;

-- ── Decision: admins or hub staff; approval needs all three checks ──
create or replace function public.admin_review_kyc(p_user_id uuid, p_decision public.kyc_status, p_reason text default null)
returns public.users language plpgsql security definer set search_path = public as $$
declare
  v_row public.users;
  v_doc public.kyc_documents;
begin
  if not public.is_kyc_reviewer() then raise exception 'Reviewers only' using errcode = '42501'; end if;
  if p_decision not in ('approved', 'rejected') then raise exception 'Decision must be approved or rejected' using errcode = '22023'; end if;
  if p_decision = 'rejected' and coalesce(trim(p_reason), '') = '' then
    raise exception 'A rejection reason is required' using errcode = '22023';
  end if;

  select * into v_doc from public.kyc_documents
   where user_id = p_user_id and deleted_at is null
   order by uploaded_at desc limit 1;

  if p_decision = 'approved' then
    if v_doc.id is null then raise exception 'There is no ID document to approve' using errcode = '22023'; end if;
    if v_doc.selfie_file_url is null or v_doc.selfie_deleted_at is not null then
      raise exception 'This submission has no selfie. Reject it and ask for a new one.' using errcode = '22023';
    end if;
    if not v_doc.name_match_confirmed or not v_doc.face_match_confirmed
       or (v_doc.document_type <> 'fayda' and not v_doc.expiry_checked) then
      raise exception 'Tick all the checks before approving' using errcode = '22023';
    end if;
    if v_doc.expiry_date is not null and v_doc.expiry_date < (now() at time zone 'utc')::date then
      raise exception 'This document has expired' using errcode = '22023';
    end if;
  end if;

  update public.users
     set kyc_status = p_decision,
         kyc_rejection_reason = case when p_decision = 'rejected' then trim(p_reason) else null end
   where id = p_user_id
  returning * into v_row;
  if v_row.id is null then raise exception 'User not found' using errcode = 'P0002'; end if;
  update public.kyc_documents set reviewed_at = now()
   where user_id = p_user_id and reviewed_at is null and deleted_at is null;
  perform public.write_audit('kyc_document', coalesce(v_doc.id, p_user_id), 'kyc_' || p_decision::text,
                             jsonb_build_object('user_id', p_user_id, 'reason', case when p_decision = 'rejected' then trim(p_reason) end));
  return v_row;
end $$;

-- ── Review queue: what reviewers need, without opening the users table ──
create or replace function public.kyc_review_queue(p_status public.kyc_status, p_limit int default 30)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_admin boolean := public.is_admin();
begin
  if not public.is_kyc_reviewer() then raise exception 'Reviewers only' using errcode = '42501'; end if;
  return coalesce((
    select jsonb_agg(row order by ord)
    from (
      select row_number() over (order by case when p_status = 'pending' then u.updated_at end asc,
                                         case when p_status <> 'pending' then u.updated_at end desc) as ord,
             jsonb_build_object(
               'id', u.id, 'full_name', u.full_name, 'country', u.country, 'role', u.role,
               'email', case when v_admin then u.email end,
               'kyc_status', u.kyc_status, 'kyc_rejection_reason', u.kyc_rejection_reason,
               'kyc_reviewed_at', u.kyc_reviewed_at,
               'documents', coalesce((
                 select jsonb_agg(to_jsonb(d) - 'user_id' order by d.uploaded_at desc)
                   from (select * from public.kyc_documents k where k.user_id = u.id order by k.uploaded_at desc limit 3) d
               ), '[]'::jsonb)
             ) as row
        from public.users u
       where u.kyc_status = p_status
       order by case when p_status = 'pending' then u.updated_at end asc,
                case when p_status <> 'pending' then u.updated_at end desc
       limit greatest(1, least(coalesce(p_limit, 30), 100))
    ) q
  ), '[]'::jsonb);
end $$;

revoke all on function public.kyc_set_check(uuid, text, boolean) from public, anon;
revoke all on function public.kyc_set_review_notes(uuid, text) from public, anon;
revoke all on function public.kyc_review_queue(public.kyc_status, int) from public, anon;
revoke all on function public.admin_review_kyc(uuid, public.kyc_status, text) from public, anon;
grant execute on function public.kyc_set_check(uuid, text, boolean) to authenticated;
grant execute on function public.kyc_set_review_notes(uuid, text) to authenticated;
grant execute on function public.kyc_review_queue(public.kyc_status, int) to authenticated;
grant execute on function public.admin_review_kyc(uuid, public.kyc_status, text) to authenticated;

-- ── Storage ─────────────────────────────────────────────────────────
do $$
begin
  if to_regclass('storage.buckets') is null then return; end if;
  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('kyc-selfies', 'kyc-selfies', false, 10485760, array['image/jpeg','image/png','image/webp','image/heic','image/heif'])
  on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

  drop policy if exists "kyc selfies: owner upload" on storage.objects;
  drop policy if exists "kyc selfies: owner or reviewer read" on storage.objects;
  create policy "kyc selfies: owner upload" on storage.objects for insert to authenticated
    with check (bucket_id = 'kyc-selfies' and public.is_active_user()
                and (storage.foldername(name))[1] = (select auth.uid())::text);
  create policy "kyc selfies: owner or reviewer read" on storage.objects for select to authenticated
    using (bucket_id = 'kyc-selfies' and public.is_active_user()
           and ((storage.foldername(name))[1] = (select auth.uid())::text or public.is_kyc_reviewer()));

  -- ID documents: hub staff can now read them too, for review.
  drop policy if exists "kyc: owner or admin read" on storage.objects;
  drop policy if exists "kyc: owner or reviewer read" on storage.objects;
  create policy "kyc: owner or reviewer read" on storage.objects for select to authenticated
    using (bucket_id = 'kyc-documents' and public.is_active_user()
           and ((storage.foldername(name))[1] = (select auth.uid())::text or public.is_kyc_reviewer()));
end $$;
