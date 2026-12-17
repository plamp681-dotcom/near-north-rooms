-- Near North Rooms — sponsorship matching. Run after schema.sql. Safe to run again.
-- sponsor_cards:    "Willing to sponsor" / "Looking for a sponsor" cards. Public sees only approved, unexpired
--                   cards and never the private contact column. Admins approve every card.
-- sponsor_messages: private "Reach out" notes. Anyone can send one; only admins can read them (they pass them on).

create table if not exists sponsor_cards (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  status      text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  role        text not null check (role in ('sponsor', 'seeking')),
  name        text not null check (char_length(name) between 1 and 40),
  identity    text check (char_length(identity) <= 40),
  sobriety    text check (char_length(sobriety) <= 40),
  home_group  text check (char_length(home_group) <= 120),
  meetings    text check (char_length(meetings) <= 300),
  about       text check (char_length(about) <= 600),
  contact     text not null check (char_length(contact) between 3 and 200),
  expires_on  date not null default (current_date + 90),
  reviewed_at timestamptz
);
alter table sponsor_cards enable row level security;
drop policy if exists "public posts cards" on sponsor_cards;
create policy "public posts cards" on sponsor_cards for insert to anon, authenticated with check (status = 'pending' and reviewed_at is null);
drop policy if exists "public reads approved cards" on sponsor_cards;
create policy "public reads approved cards" on sponsor_cards for select to anon using (status = 'approved' and expires_on >= current_date);
drop policy if exists "admin manages cards" on sponsor_cards;
create policy "admin manages cards" on sponsor_cards for all to authenticated using (is_admin()) with check (is_admin());

create table if not exists sponsor_messages (
  id         bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  card_id    bigint not null references sponsor_cards (id) on delete cascade,
  from_name  text not null check (char_length(from_name) between 1 and 40),
  contact    text not null check (char_length(contact) between 3 and 200),
  message    text check (char_length(message) <= 1000),
  status     text not null default 'new' check (status in ('new', 'passed_on', 'closed'))
);
alter table sponsor_messages enable row level security;
drop policy if exists "public sends notes" on sponsor_messages;
create policy "public sends notes" on sponsor_messages for insert to anon, authenticated with check (status = 'new');
drop policy if exists "admin reads notes" on sponsor_messages;
create policy "admin reads notes" on sponsor_messages for all to authenticated using (is_admin()) with check (is_admin());

create or replace function sponsor_flood_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from sponsor_cards where created_at > now() - interval '1 hour') +
     (select count(*) from sponsor_messages where created_at > now() - interval '1 hour') >= 40 then
    raise exception 'Too many submissions right now. Please try again later.';
  end if;
  return new;
end $$;
drop trigger if exists sponsor_cards_flood on sponsor_cards;
create trigger sponsor_cards_flood before insert on sponsor_cards for each row execute function sponsor_flood_guard();
drop trigger if exists sponsor_messages_flood on sponsor_messages;
create trigger sponsor_messages_flood before insert on sponsor_messages for each row execute function sponsor_flood_guard();

revoke all on sponsor_cards from anon;
revoke all on sponsor_messages from anon;
grant insert (role, name, identity, sobriety, home_group, meetings, about, contact) on sponsor_cards to anon;
grant select (id, role, name, identity, sobriety, home_group, meetings, about, expires_on) on sponsor_cards to anon;
grant insert (card_id, from_name, contact, message) on sponsor_messages to anon;
grant select, insert, update, delete on sponsor_cards, sponsor_messages to authenticated;
