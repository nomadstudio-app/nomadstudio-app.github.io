-- Nomad Studio: phone sign-in, welcome email settings. Run once in the Supabase SQL editor
-- (after supabase-setup.sql and supabase-images.sql).

-- 1. Phone numbers on profiles, stored as digits only (US numbers get a leading 1).
create or replace function public.normalize_phone(p text) returns text
language sql immutable as $$
  select case
    when p is null then null
    when length(regexp_replace(p, '\D', '', 'g')) = 10 then '1' || regexp_replace(p, '\D', '', 'g')
    when length(regexp_replace(p, '\D', '', 'g')) between 11 and 15 then regexp_replace(p, '\D', '', 'g')
    else null end
$$;

alter table public.profiles add column if not exists phone text;
alter table public.profiles add column if not exists welcome_sent_at timestamptz;
create unique index if not exists profiles_phone_key on public.profiles (phone) where phone is not null;

-- New sign-ups: save name, phone (if given and not already used) and the admin flag.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare ph text := public.normalize_phone(new.raw_user_meta_data->>'phone');
begin
  if ph is not null and exists (select 1 from public.profiles where phone = ph) then ph := null; end if;
  insert into public.profiles (id, email, display_name, phone, is_admin)
  values (
    new.id,
    new.email,
    coalesce(nullif(new.raw_user_meta_data->>'display_name', ''), split_part(new.email, '@', 1)),
    ph,
    lower(new.email) = 'brandonfrinzi@gmail.com'
  )
  on conflict (id) do nothing;
  return new;
end $$;

-- 2. Sign in with a phone number: returns the account's email only when the password is right.
--    Five wrong tries for one number locks that number out for 15 minutes.
create table if not exists public.phone_login_attempts (
  phone text not null,
  at timestamptz not null default now()
);
create index if not exists phone_login_attempts_phone_at on public.phone_login_attempts (phone, at);
alter table public.phone_login_attempts enable row level security;
revoke all on public.phone_login_attempts from anon, authenticated;

create or replace function public.email_for_phone_login(p_phone text, p_password text) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare ph text := public.normalize_phone(p_phone); found_email text; hash text;
begin
  if ph is null or coalesce(p_password, '') = '' then return null; end if;
  if (select count(*) from public.phone_login_attempts where phone = ph and at > now() - interval '15 minutes') >= 5 then
    raise exception 'too_many_attempts';
  end if;
  select u.email, u.encrypted_password into found_email, hash
    from public.profiles p join auth.users u on u.id = p.id
   where p.phone = ph;
  if found_email is not null and hash is not null and extensions.crypt(p_password, hash) = hash then
    delete from public.phone_login_attempts where phone = ph;
    return found_email;
  end if;
  insert into public.phone_login_attempts (phone) values (ph);
  delete from public.phone_login_attempts where at < now() - interval '1 day';
  return null;
end $$;
revoke all on function public.email_for_phone_login(text, text) from public;
grant execute on function public.email_for_phone_login(text, text) to anon, authenticated;

-- People can add or change their own phone number later.
grant update (phone) on public.profiles to authenticated;
create or replace function public.profiles_clean_phone() returns trigger
language plpgsql as $$
begin new.phone := public.normalize_phone(new.phone); return new; end $$;
drop trigger if exists profiles_clean_phone on public.profiles;
create trigger profiles_clean_phone before insert or update of phone on public.profiles
  for each row execute function public.profiles_clean_phone();

-- 3. Site settings the admin edits on the website (the welcome email lives here).
create table if not exists public.site_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.site_settings enable row level security;
drop policy if exists "site_settings: admin only" on public.site_settings;
create policy "site_settings: admin only" on public.site_settings
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
grant select, insert, update, delete on public.site_settings to authenticated;

insert into public.site_settings (key, value) values ('welcome_email', jsonb_build_object(
  'enabled', true,
  'subject', 'Welcome to Nomad Studio, {name}',
  'heading', 'Welcome aboard, {name}.',
  'body', E'Your account is ready. Your trips and car designs now save to your account, so they open on any computer you sign in to.\n\nTo get rolling, open the Trip planner and double-click the map to drop your first stop.',
  'show_button', true,
  'button_text', 'Open Nomad Studio',
  'show_tips', true,
  'tips', E'Press Cmd+K to find any app or trip\nCamping helps you score spots and find free places to sleep\nCar studio lets you design a bed for your car in 3D',
  'signoff', E'Peace, love and good roads,\nBrandon'
)) on conflict (key) do nothing;
