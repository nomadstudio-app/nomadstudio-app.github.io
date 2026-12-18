-- Nomad Studio page editor: run once in the Supabase SQL editor (after the other scripts).
-- Adds an editor role. Editors (and the admin) can change page text and photos, and the live pages update instantly.

alter table public.profiles add column if not exists is_editor boolean not null default false;

create or replace function public.is_editor() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin or is_editor from public.profiles where id = auth.uid()), false)
$$;
grant execute on function public.is_editor() to anon, authenticated;

-- The editor account: sign up with this address and it becomes an editor automatically.
-- Gmail delivers brandonfrinzi+editor@gmail.com to brandonfrinzi@gmail.com, so the code arrives in the same inbox.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, display_name, is_admin, is_editor)
  values (
    new.id,
    new.email,
    coalesce(nullif(new.raw_user_meta_data->>'display_name', ''), split_part(new.email, '@', 1)),
    lower(new.email) = 'brandonfrinzi@gmail.com',
    lower(new.email) = 'brandonfrinzi+editor@gmail.com'
  )
  on conflict (id) do nothing;
  return new;
end $$;
update public.profiles set is_editor = true where lower(email) = 'brandonfrinzi+editor@gmail.com';

-- Only the admin can make someone an editor (or take it away).
create or replace function public.set_editor(target uuid, make_editor boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Only the admin can change editors'; end if;
  update public.profiles set is_editor = make_editor where id = target;
end $$;
revoke all on function public.set_editor(uuid, boolean) from public, anon;
grant execute on function public.set_editor(uuid, boolean) to authenticated;

-- Page text lives in site_settings under keys that start with content_. Anyone can read it; editors can write it.
drop policy if exists "site_settings: anyone reads page content" on public.site_settings;
create policy "site_settings: anyone reads page content" on public.site_settings
  for select to anon, authenticated using (key like 'content\_%');
drop policy if exists "site_settings: editors write page content" on public.site_settings;
create policy "site_settings: editors write page content" on public.site_settings
  for all to authenticated using (key like 'content\_%' and public.is_editor()) with check (key like 'content\_%' and public.is_editor());
grant select on public.site_settings to anon;

-- Editors can manage shared photos too.
drop policy if exists "site_images: admin writes" on public.site_images;
drop policy if exists "site_images: editors write" on public.site_images;
create policy "site_images: editors write" on public.site_images
  for all to authenticated using (public.is_editor()) with check (public.is_editor());
drop policy if exists "site-images: admin upload" on storage.objects;
drop policy if exists "site-images: admin update" on storage.objects;
drop policy if exists "site-images: admin delete" on storage.objects;
drop policy if exists "site-images: editors upload" on storage.objects;
drop policy if exists "site-images: editors update" on storage.objects;
drop policy if exists "site-images: editors delete" on storage.objects;
create policy "site-images: editors upload" on storage.objects
  for insert to authenticated with check (bucket_id = 'site-images' and public.is_editor());
create policy "site-images: editors update" on storage.objects
  for update to authenticated using (bucket_id = 'site-images' and public.is_editor());
create policy "site-images: editors delete" on storage.objects
  for delete to authenticated using (bucket_id = 'site-images' and public.is_editor());

-- Live updates: open pages hear about published changes right away.
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'site_settings') then
    alter publication supabase_realtime add table public.site_settings;
  end if;
end $$;
