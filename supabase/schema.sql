-- Near North Rooms — Supabase database setup.
-- Paste this whole file into Supabase → SQL Editor → Run. Safe to run again.
--
-- Two tables:
--   suggestions         what the public sends in. Anyone can ADD a row; nobody but you can READ them
--                       (so contributors' optional emails stay private).
--   community_meetings  what you approved. Everyone can read these; only you can change them.
-- "You" = any account listed in the admins table. Turn OFF sign-ups in
-- Authentication → Providers → Email ("Allow new users to sign up"), create your own user, then:
--   insert into admins (user_id) select id from auth.users where email = 'YOUR-EMAIL';

create extension if not exists pgcrypto;

create table if not exists admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);
alter table admins enable row level security;
drop policy if exists "admins see themselves" on admins;
create policy "admins see themselves" on admins for select to authenticated using (user_id = auth.uid());

create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from admins where user_id = auth.uid());
$$;

-- ── Suggestions (the approval queue) ────────────────────────────────────
create table if not exists suggestions (
  id            bigint generated always as identity primary key,
  created_at    timestamptz not null default now(),
  status        text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  kind          text not null default 'new' check (kind in ('new', 'correction')),
  ref_id        text check (char_length(ref_id) <= 300),
  name          text not null check (char_length(name) between 2 and 120),
  days          smallint[] not null check (cardinality(days) between 1 and 7 and days <@ array[0,1,2,3,4,5,6]::smallint[]),
  time          text not null check (time ~ '^\d{2}:\d{2}$'),
  end_time      text check (end_time ~ '^\d{2}:\d{2}$'),
  attendance    text not null default 'in_person' check (attendance in ('in_person', 'hybrid', 'online')),
  latitude      double precision check (latitude between 41.80 and 42.00),
  longitude     double precision check (longitude between -87.80 and -87.55),
  location      text check (char_length(location) <= 120),
  address       text check (char_length(address) <= 200),
  location_notes text check (char_length(location_notes) <= 200),
  conference_url text check (char_length(conference_url) <= 300 and conference_url ~* '^https?://'),
  conference_phone text check (char_length(conference_phone) <= 60),
  types         text[] not null default '{}' check (cardinality(types) <= 30),
  notes         text check (char_length(notes) <= 1000),
  contact_email text check (char_length(contact_email) <= 200),
  reviewed_at   timestamptz,
  check (attendance = 'online' or (latitude is not null and longitude is not null)),
  check (attendance <> 'online' or conference_url is not null or conference_phone is not null)
);
alter table suggestions enable row level security;

drop policy if exists "public can suggest" on suggestions;
create policy "public can suggest" on suggestions for insert to anon, authenticated
  with check (status = 'pending' and reviewed_at is null);
drop policy if exists "admin reads suggestions" on suggestions;
create policy "admin reads suggestions" on suggestions for select to authenticated using (is_admin());
drop policy if exists "admin updates suggestions" on suggestions;
create policy "admin updates suggestions" on suggestions for update to authenticated using (is_admin()) with check (is_admin());
drop policy if exists "admin deletes suggestions" on suggestions;
create policy "admin deletes suggestions" on suggestions for delete to authenticated using (is_admin());

-- Flood guard: at most 40 new suggestions per hour across everyone.
create or replace function suggestions_flood_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from suggestions where created_at > now() - interval '1 hour') >= 40 then
    raise exception 'Too many suggestions right now. Please try again later.';
  end if;
  return new;
end $$;
drop trigger if exists suggestions_flood_guard on suggestions;
create trigger suggestions_flood_guard before insert on suggestions
  for each row execute function suggestions_flood_guard();

-- ── Community meetings (approved, public) ───────────────────────────────
create table if not exists community_meetings (
  id            bigint generated always as identity primary key,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  suggestion_id bigint references suggestions (id) on delete set null,
  name          text not null check (char_length(name) between 2 and 120),
  days          smallint[] not null check (cardinality(days) between 1 and 7),
  time          text not null check (time ~ '^\d{2}:\d{2}$'),
  end_time      text check (end_time ~ '^\d{2}:\d{2}$'),
  attendance_option text not null default 'in_person' check (attendance_option in ('in_person', 'hybrid', 'online')),
  latitude      double precision,
  longitude     double precision,
  location      text,
  formatted_address text,
  location_notes text,
  region        text,
  conference_url text,
  conference_phone text,
  types         text[] not null default '{}',
  notes         text
);
alter table community_meetings enable row level security;

drop policy if exists "everyone reads community meetings" on community_meetings;
create policy "everyone reads community meetings" on community_meetings for select to anon, authenticated using (true);
drop policy if exists "admin writes community meetings" on community_meetings;
create policy "admin writes community meetings" on community_meetings for all to authenticated using (is_admin()) with check (is_admin());

create or replace function touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
drop trigger if exists community_meetings_touch on community_meetings;
create trigger community_meetings_touch before update on community_meetings
  for each row execute function touch_updated_at();

-- Only the columns the public needs (Supabase's API also respects these grants).
revoke all on suggestions from anon;
grant insert (kind, ref_id, name, days, time, end_time, attendance, latitude, longitude, location, address,
              location_notes, conference_url, conference_phone, types, notes, contact_email) on suggestions to anon;
grant select, insert, update, delete on suggestions to authenticated;
grant select on community_meetings to anon;
grant select, insert, update, delete on community_meetings to authenticated;
