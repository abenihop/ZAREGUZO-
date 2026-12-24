-- Blog: admins write and publish articles (English, optional Amharic) from
-- /admin/blog. Anyone can read published articles. Cover and in-article
-- images live in the public "blog-images" bucket; only admins can upload.

alter type public.audit_entity_type add value if not exists 'blog_post';

create table if not exists public.blog_posts (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 100),
  title_en      text not null check (char_length(title_en) between 3 and 140),
  title_am      text check (title_am is null or char_length(title_am) <= 140),
  excerpt_en    text not null check (char_length(excerpt_en) between 10 and 300),
  excerpt_am    text check (excerpt_am is null or char_length(excerpt_am) <= 300),
  body_en       text not null check (char_length(body_en) between 20 and 60000),
  body_am       text check (body_am is null or char_length(body_am) <= 60000),
  cover_url     text check (cover_url is null or char_length(cover_url) <= 500),
  cover_alt     text check (cover_alt is null or char_length(cover_alt) <= 200),
  status        text not null default 'draft' check (status in ('draft', 'published')),
  published_at  timestamptz,
  author_id     uuid references public.users (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  check (status = 'draft' or published_at is not null)
);
create index if not exists blog_posts_published_idx on public.blog_posts (published_at desc) where status = 'published';

create trigger blog_posts_updated_at before update on public.blog_posts
  for each row execute function public.set_updated_at();
create trigger audit_blog_posts after insert or update or delete on public.blog_posts
  for each row execute function public.audit_row_change('blog_post');

alter table public.blog_posts enable row level security;
grant select on public.blog_posts to anon, authenticated;
grant insert, update, delete on public.blog_posts to authenticated;
grant all on public.blog_posts to service_role;

create policy blog_posts_read_published on public.blog_posts for select to anon, authenticated
  using (status = 'published' and published_at <= now());
create policy blog_posts_admin_read on public.blog_posts for select to authenticated using (public.is_admin());
create policy blog_posts_admin_insert on public.blog_posts for insert to authenticated with check (public.is_admin());
create policy blog_posts_admin_update on public.blog_posts for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy blog_posts_admin_delete on public.blog_posts for delete to authenticated using (public.is_admin());

-- Images (only where Supabase Storage exists)
do $$
begin
  if to_regclass('storage.buckets') is null then return; end if;
  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('blog-images', 'blog-images', true, 8388608, array['image/jpeg','image/png','image/webp'])
  on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;
  drop policy if exists blog_images_admin_insert on storage.objects;
  drop policy if exists blog_images_admin_delete on storage.objects;
  create policy blog_images_admin_insert on storage.objects for insert to authenticated
    with check (bucket_id = 'blog-images' and public.is_admin());
  create policy blog_images_admin_delete on storage.objects for delete to authenticated
    using (bucket_id = 'blog-images' and public.is_admin());
end $$;
