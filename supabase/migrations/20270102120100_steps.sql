-- How far new players come in their first days, with or without an account. Only sums again: each device adds one to each step at most once, and nothing ties two steps together.
-- So it says how many made a hero and how many ticked a habit, never whether it was the same person.
create table private.steps (
  day       date     not null, -- the player's own date
  platform  text     not null check (platform in ('web', 'android', 'ios')),
  -- open: the app opened for the first time. small: the one small thing of a first visit. tick: the first habit done. boss: the first one beaten. call: the evening reminder accepted.
  -- back2 and back7: opened on the second day, and on day 7 to 13. tick2 and tick7: a habit done on such a day.
  step      text     not null check (step in ('open', 'hero', 'habit', 'small', 'tick', 'chest', 'boss', 'call', 'widget', 'back2', 'tick2', 'back7', 'tick7')),
  n         integer  not null default 1,
  primary key (day, platform, step)
);
alter table private.steps enable row level security;
revoke all on private.steps from public, anon, authenticated;
insert into backup.what (n, tab, owner) values (62, 'private.steps', null);

-- Anybody can call it, as with any counter, so it takes only known words, each once, and no other day than today. Whoever switched off the numbers in Settings is left out here too.
create function public.count_steps(platform text, day date, steps text[]) returns void language plpgsql security definer set search_path = '' as $$
begin
  if count_steps.day is null or abs(count_steps.day - (now() at time zone 'utc')::date) > 1 or coalesce(cardinality(steps), 0) not between 1 and 13 then return; end if;
  if exists (select 1 from private.private_players p where p.user_id = auth.uid()) then return; end if;
  insert into private.steps as s (day, platform, step) select count_steps.day, count_steps.platform, x from (select distinct unnest(steps) as x) u
  on conflict on constraint steps_pkey do update set n = s.n + 1 where s.n < 10000000;
end $$;
revoke all on function public.count_steps(text, date, text[]) from public;
grant execute on function public.count_steps(text, date, text[]) to anon, authenticated;

-- One line for each day and platform, in the order a new player gets there, for Grafana.
create view private.funnel as select day, platform, coalesce(sum(n) filter (where step = 'open'), 0)::integer as opened, coalesce(sum(n) filter (where step = 'hero'), 0)::integer as heroes, coalesce(sum(n) filter (where step = 'habit'), 0)::integer as habits,
  coalesce(sum(n) filter (where step = 'small'), 0)::integer as small_things, coalesce(sum(n) filter (where step = 'tick'), 0)::integer as ticked, coalesce(sum(n) filter (where step = 'chest'), 0)::integer as chests, coalesce(sum(n) filter (where step = 'boss'), 0)::integer as bosses,
  coalesce(sum(n) filter (where step = 'call'), 0)::integer as reminders, coalesce(sum(n) filter (where step = 'widget'), 0)::integer as widgets, coalesce(sum(n) filter (where step = 'back2'), 0)::integer as back_day_2, coalesce(sum(n) filter (where step = 'tick2'), 0)::integer as ticked_day_2,
  coalesce(sum(n) filter (where step = 'back7'), 0)::integer as back_week_2, coalesce(sum(n) filter (where step = 'tick7'), 0)::integer as ticked_week_2 from private.steps group by day, platform;
revoke all on private.funnel from public, anon, authenticated;
grant select on private.funnel to grafana_reader;
