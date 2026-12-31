-- Friends. Two players who both said yes see each other's hero, how the week went in numbers, and the habits the other one chose to show, nothing else.
-- As with the leaderboard, the app reaches none of these tables, and no function hands out a user id: people are named by their player name.
create table private.friends (
  asker    uuid        not null references private.players (user_id) on delete cascade,
  asked    uuid        not null references private.players (user_id) on delete cascade,
  asked_at timestamptz not null default now(),
  since    timestamptz, -- when the other one said yes. Until then it is only a question
  primary key (asker, asked), check (asker <> asked)
);
create unique index friends_pair on private.friends (least(asker, asked), greatest(asker, asked));
create index friends_asked on private.friends (asked);

-- Someone who is blocked is never told: what they ask stays unanswered. Clans use it too.
create table private.blocks (
  by_user    uuid        not null references private.players (user_id) on delete cascade,
  player     uuid        not null references private.players (user_id) on delete cascade,
  blocked_at timestamptz not null default now(),
  primary key (by_user, player), check (by_user <> player)
);
create index blocks_player on private.blocks (player);

-- What a player shows. week: how many habits were kept and planned on the last seven days, numbers only, for friends and clans. habits: the ones chosen one by one, for friends only.
create table private.shared (
  user_id  uuid        primary key references private.players (user_id) on delete cascade,
  week     jsonb       check (jsonb_typeof(week) = 'object' and pg_column_size(week) < 500),
  habits   jsonb       not null default '[]' check (jsonb_typeof(habits) = 'array' and jsonb_array_length(habits) <= 50 and pg_column_size(habits) < 20000),
  saved_at timestamptz not null default now()
);
alter table private.friends enable row level security; alter table private.blocks enable row level security; alter table private.shared enable row level security;

create function private.blocked(a uuid, b uuid) returns boolean language sql stable set search_path = '' as $$
  select exists (select 1 from private.blocks where (by_user = a and player = b) or (by_user = b and player = a))
$$;
create function private.progress_of(who uuid) returns jsonb language sql stable set search_path = '' as $$ select week from private.shared where user_id = who $$;

-- The cards of exactly these people, ranked among each other, in the shape of the leaderboard's rows and with their week. Whoever is hidden from the public board is in it,
-- so only call it for people who agreed to be seen by the caller. Friends and clans both do.
create function private.board(people uuid[], sort text default 'renown') returns jsonb language sql stable set search_path = '' as $$
  with live as (
    select p.*, exists (select 1 from private.bots b where b.user_id = p.user_id) as bot, case when p.streak_ends > now() then p.streak else 0 end as days from private.players p where p.user_id = any (people)
  ), scored as (
    select l.*, private.renown(l.power, l.days) as renown from live l
  ), ranked as (
    select s.*, rank() over (order by case sort when 'power' then s.power when 'streak' then s.days::bigint else s.renown end desc, s.renown desc) as place from scored s
  )
  select coalesce(jsonb_agg(jsonb_build_object('place', r.place, 'name', r.name, 'side', r.side, 'race', r.race, 'style', r.style, 'level', r.level, 'power', r.power, 'wave', r.wave,
    'streak', r.days, 'best', r.best, 'renown', r.renown, 'worn', r.worn, 'book', r.book, 'joined', r.joined_at, 'me', r.user_id is not distinct from auth.uid(), 'bot', r.bot, 'week', private.progress_of(r.user_id)) order by r.place, r.joined_at), '[]'::jsonb) from ranked r
$$;

-- Another player by name, as long as it is a person. Bots answer nobody.
create function private.player_named(wanted text) returns uuid language sql stable set search_path = '' as $$
  select p.user_id from private.players p where lower(p.name) = lower(wanted) and p.user_id is distinct from auth.uid() and not exists (select 1 from private.bots b where b.user_id = p.user_id)
$$;

-- Everything the page Friends shows.
create function public.friends() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare who uuid := auth.uid(); mine uuid[];
begin
  if who is null then raise exception 'sign_in'; end if;
  select coalesce(array_agg(case when asker = who then asked else asker end), '{}') into mine from private.friends where who in (asker, asked) and since is not null;
  return jsonb_build_object(
    'friends', (select coalesce(jsonb_agg(c || jsonb_build_object('habits', coalesce((select s.habits from private.shared s join private.players p using (user_id) where p.name = c ->> 'name'), '[]'::jsonb))), '[]'::jsonb) from jsonb_array_elements(private.board(mine)) c),
    'asking', (select coalesce(jsonb_agg(c - 'week' - 'place'), '[]'::jsonb) from jsonb_array_elements(private.board((select array_agg(f.asker) from private.friends f where f.asked = who and f.since is null and not private.blocked(f.asker, who)))) c),
    'asked', (select coalesce(jsonb_agg(p.name order by f.asked_at desc), '[]'::jsonb) from private.friends f join private.players p on p.user_id = f.asked where f.asker = who and f.since is null),
    'blocked', (select coalesce(jsonb_agg(p.name order by p.name), '[]'::jsonb) from private.blocks b join private.players p on p.user_id = b.player where b.by_user = who),
    'shares', (select coalesce((select s.week is not null or s.habits <> '[]'::jsonb from private.shared s where s.user_id = who), false)));
end $$;

-- Looking for somebody: the whole name finds anyone, the start of it only who is on the public leaderboard.
create function public.find_players(wanted text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'sign_in'; end if;
  if length(coalesce(wanted, '')) < 3 then return '[]'::jsonb; end if;
  return (select coalesce(jsonb_agg(c - 'week' - 'place'), '[]'::jsonb) from jsonb_array_elements(private.board((select array_agg(x.user_id) from (
    select p.user_id from private.players p where p.user_id <> auth.uid() and not exists (select 1 from private.bots b where b.user_id = p.user_id)
      and (lower(p.name) = lower(wanted) or (p.listed and starts_with(lower(p.name), lower(wanted)))) order by lower(p.name) = lower(wanted) desc, p.seen_at desc limit 10) x))) c);
end $$;

-- Asks somebody to be friends, or says yes when they have asked already. Answers 'asked' or 'friends'.
create function public.ask_friend(player_name text) returns text language plpgsql security definer set search_path = '' as $$
declare who uuid := auth.uid(); other uuid := private.player_named(player_name);
begin
  if who is null then raise exception 'sign_in'; end if;
  if not exists (select 1 from private.players where user_id = who) then raise exception 'no_name'; end if;
  if other is null then raise exception 'no_player'; end if;
  if (select count(*) from private.friends where who in (asker, asked) and since is not null) >= 200 or (select count(*) from private.friends where asker = who and since is null) >= 50 then raise exception 'too_many_friends'; end if;
  delete from private.blocks where by_user = who and player = other;
  update private.friends set since = now() where asker = other and asked = who and since is null and not private.blocked(who, other);
  insert into private.friends (asker, asked) values (who, other) on conflict do nothing;
  return case when exists (select 1 from private.friends where since is not null and ((asker = who and asked = other) or (asker = other and asked = who))) then 'friends' else 'asked' end;
end $$;
-- Yes or no to somebody who asked. A no deletes the question and is not told.
create function public.answer_friend(player_name text, yes boolean) returns void language plpgsql security definer set search_path = '' as $$
declare who uuid := auth.uid(); other uuid := private.player_named(player_name);
begin
  if who is null then raise exception 'sign_in'; end if;
  if yes then
    if (select count(*) from private.friends where who in (asker, asked) and since is not null) >= 200 then raise exception 'too_many_friends'; end if;
    update private.friends set since = now() where asker = other and asked = who and since is null;
    if not found and not exists (select 1 from private.friends where asker in (who, other) and asked in (who, other) and since is not null) then raise exception 'no_player'; end if;
  else delete from private.friends where asker = other and asked = who and since is null; end if;
end $$;
-- Ends a friendship, or takes a question back.
create function public.drop_friend(player_name text) returns void language plpgsql security definer set search_path = '' as $$
declare who uuid := auth.uid(); other uuid := private.player_named(player_name);
begin
  if who is null then raise exception 'sign_in'; end if;
  delete from private.friends where (asker = who and asked = other) or (asker = other and asked = who and since is not null);
end $$;
create function public.block_player(player_name text, blocked boolean) returns void language plpgsql security definer set search_path = '' as $$
declare who uuid := auth.uid(); other uuid := private.player_named(player_name);
begin
  if who is null then raise exception 'sign_in'; end if;
  if not blocked then delete from private.blocks where by_user = who and player = other; return; end if;
  if other is null then raise exception 'no_player'; end if;
  perform public.drop_friend(player_name);
  insert into private.blocks (by_user, player) values (who, other) on conflict do nothing;
end $$;

-- What the caller shows from now on. Nothing at all takes the entry away. Does nothing for someone without a name.
create function public.share_progress(week jsonb, habits jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare who uuid := auth.uid(); shown jsonb := coalesce(nullif(habits, 'null'::jsonb), '[]'::jsonb); w jsonb := nullif(week, 'null'::jsonb);
begin
  if who is null then raise exception 'sign_in'; end if;
  if w is null and shown = '[]'::jsonb then delete from private.shared where user_id = who; return; end if;
  if not exists (select 1 from private.players where user_id = who) then return; end if;
  insert into private.shared (user_id, week, habits) values (who, w, shown) on conflict (user_id) do update set week = excluded.week, habits = excluded.habits, saved_at = now();
end $$;

-- Starting over takes away what was shown. The friends stay. Beside reset_player, so that neither has to be written again for the other.
create function private.reset_shared() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and old.data is not distinct from new.data then return null; end if;
  delete from private.shared where user_id = new.user_id; return null;
end $$;
create trigger records_reset_shared after insert or update on public.records for each row when (new.key = 'reset' and new.data is not null) execute function private.reset_shared();

-- What the nightly copy holds is a list now, so a new table is one more line: insert into backup.what values (...).
create table backup.what (n integer primary key, tab text not null unique, owner text);
alter table backup.what enable row level security;
insert into backup.what (n, tab, owner) select n, tab, owner from backup.tables();
insert into backup.what (n, tab, owner) values (20, 'private.friends', 'asker'), (21, 'private.blocks', 'by_user'), (22, 'private.shared', 'user_id');
create or replace function backup.tables() returns table (n integer, tab text, owner text) language sql stable set search_path = '' as $$ select w.n, w.tab, w.owner from backup.what w order by w.n $$;

-- Whoever deletes their account also leaves the copies of other people's friends and blocks.
create or replace function public.delete_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  delete from backup.copies where who = auth.uid();
  update backup.copies c set rows = coalesce((select jsonb_agg(r) from jsonb_array_elements(c.rows) r where auth.uid()::text is distinct from coalesce(r ->> 'asked', r ->> 'player')), '[]'::jsonb)
    where c.tab in ('private.friends', 'private.blocks') and c.rows::text like '%' || auth.uid() || '%';
  delete from backup.copies where rows = '[]'::jsonb;
  delete from auth.users where id = auth.uid();
end $$;

revoke all on all functions in schema private from public, anon, authenticated;
revoke all on all tables in schema private from public, anon, authenticated;
revoke all on backup.what from public, anon, authenticated;
revoke all on function backup.tables() from public, anon, authenticated;
revoke all on function public.friends(), public.find_players(text), public.ask_friend(text), public.answer_friend(text, boolean), public.drop_friend(text), public.block_player(text, boolean), public.share_progress(jsonb, jsonb) from public, anon;
grant execute on function public.friends(), public.find_players(text), public.ask_friend(text), public.answer_friend(text, boolean), public.drop_friend(text), public.block_player(text, boolean), public.share_progress(jsonb, jsonb) to authenticated;
