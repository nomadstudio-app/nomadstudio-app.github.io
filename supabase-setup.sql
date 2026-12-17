-- Nomad Studio accounts: run once in the Supabase SQL editor.
-- Creates a profile for every sign-up, a private data row per user, and an admin flag for the owner.

create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  email text,
  display_name text,
  created_at timestamptz not null default now(),
  last_seen timestamptz default now(),
  is_admin boolean not null default false
);

create table if not exists public.user_data (
  user_id uuid primary key references auth.users on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.user_data enable row level security;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false)
$$;

drop policy if exists "profiles: read own or admin" on public.profiles;
create policy "profiles: read own or admin" on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_admin());

drop policy if exists "profiles: update own" on public.profiles;
create policy "profiles: update own" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- Users may only change their own name and last-seen time, never the admin flag.
revoke insert, update, delete on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (display_name, last_seen) on public.profiles to authenticated;

drop policy if exists "user_data: own" on public.user_data;
create policy "user_data: own" on public.user_data
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke all on public.user_data from anon;
grant select, insert, update, delete on public.user_data to authenticated;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, display_name, is_admin)
  values (
    new.id,
    new.email,
    coalesce(nullif(new.raw_user_meta_data->>'display_name', ''), split_part(new.email, '@', 1)),
    lower(new.email) = 'brandonfrinzi@gmail.com'
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Backfill profiles for any accounts created before this script ran.
insert into public.profiles (id, email, display_name, is_admin, created_at)
select u.id, u.email, split_part(u.email, '@', 1), lower(u.email) = 'brandonfrinzi@gmail.com', u.created_at
from auth.users u
on conflict (id) do nothing;
