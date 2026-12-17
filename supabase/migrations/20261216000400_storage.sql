-- ════════════════════════════════════════════════════════════════════
-- Zareguzo — 0400 · Storage buckets and policies
-- Path conventions (first folder is checked by the policies):
--   kyc-documents     {user_id}/{uuid}.{ext}             private
--   item-photos       {user_id}/{uuid}.{ext}             public read
--   handover-photos   {match_id}/{uuid}.{ext}            private
--   dispute-evidence  {match_id}/{user_id}/{uuid}.{ext}  private
-- ════════════════════════════════════════════════════════════════════

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('kyc-documents',    'kyc-documents',    false, 10485760, array['image/jpeg','image/png','image/webp','image/heic','image/heif','application/pdf']),
  ('item-photos',      'item-photos',      true,   8388608, array['image/jpeg','image/png','image/webp','image/heic','image/heif']),
  ('handover-photos',  'handover-photos',  false,  8388608, array['image/jpeg','image/png','image/webp','image/heic','image/heif']),
  ('dispute-evidence', 'dispute-evidence', false, 15728640, array['image/jpeg','image/png','image/webp','image/heic','image/heif','application/pdf'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- kyc-documents: owner uploads/reads own; admins read. Deletion by the purge job (service role).
create policy "kyc: owner upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'kyc-documents' and public.is_active_user()
              and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "kyc: owner or admin read" on storage.objects for select to authenticated
  using (bucket_id = 'kyc-documents' and public.is_active_user()
         and ((storage.foldername(name))[1] = (select auth.uid())::text or public.is_admin()));

-- item-photos: public bucket (served by public URL); owners manage their own folder.
create policy "items: owner upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'item-photos' and public.is_active_user()
              and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "items: owner read" on storage.objects for select to authenticated
  using (bucket_id = 'item-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "items: owner delete" on storage.objects for delete to authenticated
  using (bucket_id = 'item-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- handover-photos: match parties and hub staff upload; parties, hub staff and admins read.
create policy "handover: party or hub upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'handover-photos' and public.is_active_user()
              and (public.is_match_party_text((storage.foldername(name))[1]) or public.is_hub_staff() or public.is_admin()));
create policy "handover: party, hub or admin read" on storage.objects for select to authenticated
  using (bucket_id = 'handover-photos' and public.is_active_user()
         and (public.is_match_party_text((storage.foldername(name))[1]) or public.is_hub_staff() or public.is_admin()));

-- dispute-evidence: each party uploads into {match_id}/{own id}/; parties and admins read.
create policy "dispute: party upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'dispute-evidence' and public.is_active_user()
              and public.is_match_party_text((storage.foldername(name))[1])
              and (storage.foldername(name))[2] = (select auth.uid())::text);
create policy "dispute: party or admin read" on storage.objects for select to authenticated
  using (bucket_id = 'dispute-evidence' and public.is_active_user()
         and (public.is_match_party_text((storage.foldername(name))[1]) or public.is_admin()));
