-- The leaderboard. A player appears only after choosing a name, and only game facts are kept here: never an email, a habit or a meal.
-- The tables sit in a schema the app cannot reach. Everything goes through the functions below, which never hand out a user id.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table private.players (
  user_id     uuid        primary key references auth.users (id) on delete cascade,
  name        text        not null check (name ~ '^[A-Za-z][A-Za-z0-9_]{2,15}$'),
  listed      boolean     not null default true,
  race        text        not null check (race in ('human', 'dwarf', 'elf', 'orc', 'goblin', 'ogre')),
  side        text        generated always as (case when race in ('human', 'dwarf', 'elf') then 'dawn' else 'maw' end) stored,
  style       text        not null default 'heavy' check (style in ('heavy', 'shield', 'swift', 'bow', 'staff')),
  level       integer     not null default 1 check (level between 1 and 999),
  power       bigint      not null default 0 check (power between 0 and 1000000000000000),
  wave        integer     not null default 1 check (wave between 1 and 10000000),
  streak      integer     not null default 0 check (streak between 0 and 36500), -- days
  best        integer     not null default 0 check (best between 0 and 36500),
  streak_ends timestamptz not null default now(), -- when it breaks if nothing more is done, so nobody has to open the app for it to end
  worn        jsonb       not null default '{}' check (jsonb_typeof(worn) = 'object' and pg_column_size(worn) < 2000),
  named_at    timestamptz not null default now(),
  seen_at     timestamptz not null default now(),
  joined_at   timestamptz not null default now()
);
create unique index players_name on private.players (lower(name));

-- Words that may not be part of a name (whole = false) or be the whole name. Filled in on the server, not in this public file.
create table private.barred_names (word text primary key, whole boolean not null default false);
insert into private.barred_names (word, whole) values
  ('admin', false), ('moderator', false), ('streakblade', false), ('support', true), ('official', false), ('system', true), ('staff', true), ('mod', true), ('owner', true), ('claude', true), ('anthropic', false), ('null', true), ('undefined', true), ('deleted', true), ('you', true);

create table private.reports (
  id        bigint      generated always as identity primary key,
  by_user   uuid        not null references auth.users (id) on delete cascade,
  player    uuid        not null references private.players (user_id) on delete cascade,
  name      text        not null, -- as it was at the time
  sent_at   timestamptz not null default now(),
  unique (by_user, player, name)
);
create index reports_player on private.reports (player);
alter table private.players enable row level security;
alter table private.barred_names enable row level security;
alter table private.reports enable row level security;

-- Power grows ever faster, so its cube root is used: that rises evenly with how strong a hero really is. Each day of the streak adds 1%, up to 100 days.
create function private.renown(power bigint, streak integer) returns bigint language sql immutable set search_path = '' as $$
  select round(100 * cbrt(greatest(power, 0) / 100.0) * (1 + least(greatest(streak, 0), 100) / 100.0))::bigint
$$;

create function private.name_problem(wanted text, who uuid) returns text language plpgsql stable set search_path = '' as $$
declare plain text := replace(translate(lower(wanted), '0134578', 'oieastb'), '_', '');
begin
  if wanted is null or wanted !~ '^[A-Za-z][A-Za-z0-9_]{2,15}$' then return 'name_shape'; end if;
  if exists (select 1 from private.barred_names b where case when b.whole then plain = b.word or lower(wanted) = b.word else position(b.word in plain) > 0 end) then return 'name_barred'; end if;
  if exists (select 1 from private.players p where lower(p.name) = lower(wanted) and p.user_id <> who) then return 'name_taken'; end if;
  return null;
end $$;

-- What the app says about the hero. The game runs on the device, so this is taken on trust within the limits of the table.
create function private.write_player(who uuid, p jsonb) returns void language plpgsql set search_path = '' as $$
begin
  update private.players set
    race = coalesce(p ->> 'race', race), style = coalesce(p ->> 'style', style),
    level = coalesce((p ->> 'level')::integer, level), power = coalesce((p ->> 'power')::bigint, power), wave = coalesce((p ->> 'wave')::integer, wave),
    streak = coalesce((p ->> 'streak')::integer, streak), best = greatest(coalesce((p ->> 'best')::integer, best), coalesce((p ->> 'streak')::integer, 0)),
    streak_ends = least(coalesce((p ->> 'ends')::timestamptz, streak_ends), now() + interval '15 days'),
    worn = case when jsonb_typeof(p -> 'worn') = 'object' then p -> 'worn' else worn end, seen_at = now()
  where user_id = who;
end $$;

-- Takes a name, or changes it. The first call also puts the player on the board.
create function public.claim_name(wanted text, hero jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare who uuid := auth.uid(); problem text; had private.players;
begin
  if who is null then raise exception 'sign_in'; end if;
  problem := private.name_problem(wanted, who); if problem is not null then raise exception '%', problem; end if;
  select * into had from private.players where user_id = who;
  if had.user_id is null then insert into private.players (user_id, name, race) values (who, wanted, hero ->> 'race');
  elsif had.name <> wanted then
    if lower(had.name) <> lower(wanted) and had.named_at > now() - interval '1 day' and had.named_at > had.joined_at then raise exception 'name_wait'; end if;
    update private.players set name = wanted, named_at = now() where user_id = who;
  end if;
  perform private.write_player(who, hero);
exception when unique_violation then raise exception 'name_taken';
end $$;

-- Keeps the player's entry fresh. Does nothing for someone without a name.
create function public.save_player(hero jsonb) returns void language plpgsql security definer set search_path = '' as $$
begin if auth.uid() is null then raise exception 'sign_in'; end if; perform private.write_player(auth.uid(), hero); end $$;

create function public.show_player(shown boolean) returns void language plpgsql security definer set search_path = '' as $$
begin if auth.uid() is null then raise exception 'sign_in'; end if; update private.players set listed = coalesce(shown, true) where user_id = auth.uid(); end $$;

create function public.report_player(player_name text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'sign_in'; end if;
  if (select count(*) from private.reports where by_user = auth.uid() and sent_at > now() - interval '1 day') >= 20 then raise exception 'too_many'; end if;
  insert into private.reports (by_user, player, name) select auth.uid(), user_id, name from private.players where lower(name) = lower(player_name) and user_id <> auth.uid() on conflict do nothing;
end $$;

-- The top 100 by 'renown', 'power' or 'streak', of everyone or of one side, plus the caller's own place and how the two sides compare.
create function public.leaderboard(sort text default 'renown', only_side text default null) returns jsonb language sql stable security definer set search_path = '' as $$
  with live as (
    select p.*, case when p.streak_ends > now() then p.streak else 0 end as days from private.players p
  ), scored as (
    select l.*, private.renown(l.power, l.days) as renown from live l
  ), ranked as (
    select s.*, rank() over (order by case sort when 'power' then s.power when 'streak' then s.days::bigint else s.renown end desc, s.renown desc) as place
    from scored s where s.listed and (only_side is null or s.side = only_side)
  ), cards as (
    select r.place, r.joined_at, r.user_id = auth.uid() as me, jsonb_build_object('place', r.place, 'name', r.name, 'side', r.side, 'race', r.race, 'style', r.style, 'level', r.level, 'power', r.power, 'wave', r.wave,
      'streak', r.days, 'best', r.best, 'renown', r.renown, 'worn', r.worn, 'joined', r.joined_at, 'me', r.user_id = auth.uid()) as card
    from ranked r
  )
  select case when auth.uid() is null then null else jsonb_build_object(
    'rows', coalesce((select jsonb_agg(c.card order by c.place, c.joined_at) from (select * from cards order by place, joined_at limit 100) c), '[]'::jsonb),
    'me', (select jsonb_build_object('name', s.name, 'listed', s.listed, 'side', s.side, 'race', s.race, 'style', s.style, 'level', s.level, 'power', s.power, 'wave', s.wave, 'streak', s.days, 'best', s.best, 'renown', s.renown, 'worn', s.worn, 'joined', s.joined_at, 'me', true,
      'place', (select c.place from cards c where c.me)) from scored s where s.user_id = auth.uid()),
    'sides', (select jsonb_object_agg(x.side, jsonb_build_object('players', x.n, 'renown', x.total)) from (select side, count(*) as n, sum(renown) as total from scored where listed group by side) x)
  ) end
$$;

revoke all on all functions in schema private from public, anon, authenticated;
revoke all on function public.claim_name(text, jsonb), public.save_player(jsonb), public.show_player(boolean), public.report_player(text), public.leaderboard(text, text) from public, anon;
grant execute on function public.claim_name(text, jsonb), public.save_player(jsonb), public.show_player(boolean), public.report_player(text), public.leaderboard(text, text) to authenticated;
