-- Analytics: one line per player per day, with bots marked by the server. Only numbers about the game and how many habits were planned and kept:
-- never what a habit is called, an email, food or weight. Nobody can read this through the app.
create table private.days (
  user_id   uuid        not null references auth.users (id) on delete cascade,
  day       date        not null, -- the player's own date
  n         integer     not null check (n between 1 and 36500), -- their first day is 1
  due       smallint    not null check (due between 0 and 200), -- habits planned
  done      smallint    not null check (done between 0 and 200), -- habits kept
  effort    smallint    not null check (effort between 0 and 1000),
  flame     smallint    not null check (flame between 0 and 1000),
  streak    integer     not null check (streak between 0 and 36500),
  level     integer     not null check (level between 1 and 999),
  power     bigint      not null check (power between 0 and 1000000000000000),
  wave      integer     not null check (wave between 1 and 10000000), -- the furthest ever
  climb     integer     not null check (climb between 0 and 100000),
  rank      smallint    not null check (rank between 0 and 20), -- how good the outfit is, from Nobody to Legend
  items     integer     not null check (items between 0 and 100000),
  opened    integer     not null check (opened between 0 and 1000000), -- chests, over all days
  waiting   integer     not null check (waiting between 0 and 1000000), -- chests not opened yet
  gold      bigint      not null check (gold between 0 and 1000000000000000),
  app       text        not null default '' check (length(app) <= 20),
  platform  text        not null default '' check (platform in ('', 'web', 'android', 'bot')),
  seen_at   timestamptz not null default now(),
  primary key (user_id, day)
);
create index days_day on private.days (day);
-- Who is a bot. Only the server writes here, so nobody can pass for one or hide being one.
create table private.bots (id text primary key check (id ~ '^[a-z0-9-]{2,30}$'), user_id uuid not null unique references auth.users (id) on delete cascade, started_at timestamptz not null default now());
-- Switches for the server. show_bots: whether the leaderboard lists them.
create table private.switches (name text primary key, on_now boolean not null);
insert into private.switches values ('show_bots', true);
-- Players who would rather not take part. Kept here and not on a device, so it holds on all of them.
create table private.private_players (user_id uuid primary key references auth.users (id) on delete cascade, since timestamptz not null default now());
alter table private.private_players enable row level security;
alter table private.days enable row level security; alter table private.bots enable row level security; alter table private.switches enable row level security;

-- For looking things up: every day with who it was, and each day summed up for bots and for real players apart.
create view private.activity as select b.user_id is not null as bot, b.id as bot_id, p.name, d.* from private.days d left join private.bots b using (user_id) left join private.players p using (user_id);
create view private.daily as select day, bot, count(*) as players, count(*) filter (where done > 0) as active, count(*) filter (where n = 1) as new, round(avg(done::numeric / nullif(due, 0)), 2) as kept, round(avg(effort)) as effort,
  round(avg(level), 1) as level, percentile_disc(.5) within group (order by wave) as wave, percentile_disc(.5) within group (order by power) as power, max(streak) as longest_streak from private.activity group by day, bot;

-- The app's daily line for the signed-in player. Sending a day again replaces it.
create function public.log_days(days jsonb) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'sign_in'; end if;
  if jsonb_typeof(days) is distinct from 'array' or jsonb_array_length(days) > 100 then raise exception 'too_many'; end if;
  if exists (select 1 from private.private_players where user_id = auth.uid()) then return; end if;
  insert into private.days as d (user_id, day, n, due, done, effort, flame, streak, level, power, wave, climb, rank, items, opened, waiting, gold, app, platform)
  select auth.uid(), x.day, x.n, x.due, x.done, x.effort, x.flame, x.streak, x.level, x.power, x.wave, x.climb, x.rank, x.items, x.opened, x.waiting, x.gold, coalesce(x.app, ''), coalesce(x.platform, '')
  from jsonb_to_recordset(days) as x (day date, n integer, due smallint, done smallint, effort smallint, flame smallint, streak integer, level integer, power bigint, wave integer, climb integer, rank smallint, items integer, opened integer, waiting integer, gold bigint, app text, platform text)
  where x.day <= (now() + interval '14 hours')::date
  on conflict (user_id, day) do update set n = excluded.n, due = excluded.due, done = excluded.done, effort = excluded.effort, flame = excluded.flame, streak = excluded.streak, level = excluded.level, power = excluded.power, wave = excluded.wave, climb = excluded.climb,
    rank = excluded.rank, items = excluded.items, opened = excluded.opened, waiting = excluded.waiting, gold = excluded.gold, app = excluded.app, platform = excluded.platform, seen_at = now();
end $$;
-- Whether the signed-in player takes part. Pass true or false to change it, or nothing to ask. Leaving deletes what was kept.
create function public.share_days(wanted boolean default null) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'sign_in'; end if;
  if wanted then delete from private.private_players where user_id = auth.uid();
  elsif not wanted then insert into private.private_players (user_id) values (auth.uid()) on conflict do nothing; delete from private.days where user_id = auth.uid(); end if;
  return not exists (select 1 from private.private_players where user_id = auth.uid());
end $$;
revoke all on function public.log_days(jsonb), public.share_days(boolean) from public, anon;
grant execute on function public.log_days(jsonb), public.share_days(boolean) to authenticated;

-- The account behind a bot, made the first time. It has no email and no password, so nobody can sign in to it. Called only by supabase/functions/bots.
create function private.bot(bot_id text) returns uuid language plpgsql set search_path = '' as $$
declare who uuid;
begin
  select user_id into who from private.bots where id = bot_id; if who is not null then return who; end if;
  who := gen_random_uuid();
  insert into auth.users (id, instance_id, aud, role, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change)
  values (who, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', '{"bot": true}', '{}', now(), now(), '', '', '', '');
  insert into private.bots (id, user_id) values (bot_id, who); return who;
end $$;
revoke all on all functions in schema private from public, anon, authenticated;
revoke all on all tables in schema private from public, anon, authenticated;

-- Starting over also clears the days kept here.
create or replace function private.reset_player() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and old.data is not distinct from new.data then return null; end if;
  update private.players set level = 1, power = 0, wave = 1, streak = 0, best = 0, streak_ends = now(), worn = '{}' where user_id = new.user_id;
  delete from private.days where user_id = new.user_id;
  return null;
end $$;

-- The same board as before, which now says who is a bot and can leave them out.
create or replace function public.leaderboard(sort text default 'renown', only_side text default null) returns jsonb language sql stable security definer set search_path = '' as $$
  with live as (
    select p.*, b.user_id is not null as bot, case when p.streak_ends > now() then p.streak else 0 end as days from private.players p left join private.bots b using (user_id)
    where b.user_id is null or (select w.on_now from private.switches w where w.name = 'show_bots')
  ), scored as (
    select l.*, private.renown(l.power, l.days) as renown from live l
  ), ranked as (
    select s.*, rank() over (order by case sort when 'power' then s.power when 'streak' then s.days::bigint else s.renown end desc, s.renown desc) as place
    from scored s where s.listed and (only_side is null or s.side = only_side)
  ), cards as (
    select r.place, r.joined_at, r.user_id = auth.uid() as me, jsonb_build_object('place', r.place, 'name', r.name, 'side', r.side, 'race', r.race, 'style', r.style, 'level', r.level, 'power', r.power, 'wave', r.wave,
      'streak', r.days, 'best', r.best, 'renown', r.renown, 'worn', r.worn, 'joined', r.joined_at, 'me', r.user_id = auth.uid(), 'bot', r.bot) as card
    from ranked r
  )
  select case when auth.uid() is null then null else jsonb_build_object(
    'rows', coalesce((select jsonb_agg(c.card order by c.place, c.joined_at) from (select * from cards order by place, joined_at limit 100) c), '[]'::jsonb),
    'me', (select jsonb_build_object('name', s.name, 'listed', s.listed, 'side', s.side, 'race', s.race, 'style', s.style, 'level', s.level, 'power', s.power, 'wave', s.wave, 'streak', s.days, 'best', s.best, 'renown', s.renown, 'worn', s.worn, 'joined', s.joined_at, 'me', true,
      'place', (select c.place from cards c where c.me)) from scored s where s.user_id = auth.uid()),
    'sides', (select jsonb_object_agg(x.side, jsonb_build_object('players', x.n, 'renown', x.total)) from (select side, count(*) as n, sum(renown) as total from scored where listed group by side) x)
  ) end
$$;
