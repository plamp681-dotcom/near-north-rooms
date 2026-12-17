-- Near North Rooms — Fellowship & Events. Run after schema.sql. Safe to run again.
-- One table: the public can SUGGEST an event (status 'pending'); everyone can read APPROVED
-- upcoming events; only admins can approve, edit or delete. Contributors' emails are never public.

create table if not exists events (
  id            bigint generated always as identity primary key,
  created_at    timestamptz not null default now(),
  status        text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  title         text not null check (char_length(title) between 2 and 120),
  starts_on     date not null,
  ends_on       date,
  start_time    text not null check (start_time ~ '^\d{2}:\d{2}$'),
  end_time      text check (end_time ~ '^\d{2}:\d{2}$'),
  attendance    text not null default 'in_person' check (attendance in ('in_person', 'hybrid', 'online')),
  latitude      double precision check (latitude between 41.80 and 42.00),
  longitude     double precision check (longitude between -87.80 and -87.55),
  location      text check (char_length(location) <= 120),
  address       text check (char_length(address) <= 200),
  location_notes text check (char_length(location_notes) <= 200),
  conference_url text check (char_length(conference_url) <= 300 and conference_url ~* '^https?://'),
  host          text check (char_length(host) <= 120),
  category      text check (char_length(category) <= 40),
  cost          text check (char_length(cost) <= 60),
  link          text check (char_length(link) <= 300 and link ~* '^https?://'),
  description   text check (char_length(description) <= 2000),
  contact_email text check (char_length(contact_email) <= 200),
  reviewed_at   timestamptz,
  check (ends_on is null or ends_on >= starts_on),
  check (attendance = 'online' or (latitude is not null and longitude is not null))
);
alter table events enable row level security;

drop policy if exists "public suggests events" on events;
create policy "public suggests events" on events for insert to anon, authenticated
  with check (status = 'pending' and reviewed_at is null);
drop policy if exists "public reads approved events" on events;
create policy "public reads approved events" on events for select to anon
  using (status = 'approved' and coalesce(ends_on, starts_on) >= current_date - 1);
drop policy if exists "admin manages events" on events;
create policy "admin manages events" on events for all to authenticated using (is_admin()) with check (is_admin());

create or replace function events_flood_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from events where created_at > now() - interval '1 hour') >= 30 then
    raise exception 'Too many event suggestions right now. Please try again later.';
  end if;
  return new;
end $$;
drop trigger if exists events_flood_guard on events;
create trigger events_flood_guard before insert on events for each row execute function events_flood_guard();

revoke all on events from anon;
grant insert (title, starts_on, ends_on, start_time, end_time, attendance, latitude, longitude, location, address,
              location_notes, conference_url, host, category, cost, link, description, contact_email) on events to anon;
grant select (id, status, title, starts_on, ends_on, start_time, end_time, attendance, latitude, longitude, location,
              address, location_notes, conference_url, host, category, cost, link, description) on events to anon;
grant select, insert, update, delete on events to authenticated;

-- ── Service opportunities live in the same table (kind = 'service'); they may be ongoing (no date). ──
alter table events add column if not exists kind text not null default 'event' check (kind in ('event', 'service'));
alter table events add column if not exists how_to_help text check (char_length(how_to_help) <= 500);
alter table events alter column starts_on drop not null;
alter table events alter column start_time drop not null;
alter table events drop constraint if exists events_dated_check;
alter table events add constraint events_dated_check check (kind = 'service' or (starts_on is not null and start_time is not null));
drop policy if exists "public reads approved events" on events;
create policy "public reads approved events" on events for select to anon
  using (status = 'approved' and (kind = 'service' or coalesce(ends_on, starts_on) >= current_date - 1));
grant insert (kind, how_to_help) on events to anon;
grant select (kind, how_to_help) on events to anon;
