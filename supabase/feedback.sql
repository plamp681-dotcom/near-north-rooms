-- Near North Rooms — comments, feedback and suggestions from the menu. Run after schema.sql. Safe to run again.
-- feedback: anyone can SEND a note; nobody but admins can READ them. Nothing is ever shown on the site.

create table if not exists feedback (
  id            bigint generated always as identity primary key,
  created_at    timestamptz not null default now(),
  topic         text not null default 'idea' check (topic in ('idea', 'problem', 'meeting', 'thanks', 'other')),
  message       text not null check (char_length(message) between 3 and 2000),
  contact_email text check (char_length(contact_email) <= 200),
  page          text check (char_length(page) <= 40),          -- which part of the app they were in
  status        text not null default 'new' check (status in ('new', 'done'))
);
alter table feedback enable row level security;

drop policy if exists "public sends feedback" on feedback;
create policy "public sends feedback" on feedback for insert to anon, authenticated with check (status = 'new');
drop policy if exists "admin manages feedback" on feedback;
create policy "admin manages feedback" on feedback for all to authenticated using (is_admin()) with check (is_admin());

-- Flood guard: at most 30 notes per hour across everyone.
create or replace function feedback_flood_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from feedback where created_at > now() - interval '1 hour') >= 30 then
    raise exception 'Too many messages right now. Please try again later.';
  end if;
  return new;
end $$;
drop trigger if exists feedback_flood_guard on feedback;
create trigger feedback_flood_guard before insert on feedback for each row execute function feedback_flood_guard();

-- The public may only add a note, with these columns. They can never read the table.
revoke all on feedback from anon;
grant insert (topic, message, contact_email, page) on feedback to anon;
grant select, insert, update, delete on feedback to authenticated;
