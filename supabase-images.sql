-- Nomad Studio shared photos: run once in the Supabase SQL editor (after supabase-setup.sql).
-- Anyone can view the photos; only the admin can add or remove them.

create table if not exists public.site_images (
  id uuid primary key default gen_random_uuid(),
  path text not null,
  url text not null,
  caption text,
  placement text not null default 'gallery' check (placement in ('hero', 'gallery', 'landing')),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid()
);

alter table public.site_images enable row level security;

drop policy if exists "site_images: anyone can read" on public.site_images;
create policy "site_images: anyone can read" on public.site_images
  for select to anon, authenticated using (true);

drop policy if exists "site_images: admin writes" on public.site_images;
create policy "site_images: admin writes" on public.site_images
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

grant select on public.site_images to anon, authenticated;
grant insert, update, delete on public.site_images to authenticated;
grant execute on function public.is_admin() to anon, authenticated;

-- Public storage bucket for the photo files (5 MB per file, images only).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site-images', 'site-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "site-images: admin upload" on storage.objects;
create policy "site-images: admin upload" on storage.objects
  for insert to authenticated with check (bucket_id = 'site-images' and public.is_admin());

drop policy if exists "site-images: admin update" on storage.objects;
create policy "site-images: admin update" on storage.objects
  for update to authenticated using (bucket_id = 'site-images' and public.is_admin());

drop policy if exists "site-images: admin delete" on storage.objects;
create policy "site-images: admin delete" on storage.objects
  for delete to authenticated using (bucket_id = 'site-images' and public.is_admin());
