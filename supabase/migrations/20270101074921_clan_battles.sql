-- Clan banners and battles. Every Monday a clan is matched with one of the other side, the habits of the week make its members strong, and on Sunday at 10:00 UTC the two armies meet.
-- This file decides who marches, how strong they are, who meets whom and what a win is worth. The fight itself is src/game/rules/battle.ts, which the edge function 'battles' plays once
-- for each battle and writes down here. Nobody's week is ever shown to anyone: a member sees who marches, never how it went for them.
alter table private.clans add column side text check (side in ('dawn', 'maw')), add column banner jsonb not null default '{}' check (jsonb_typeof(banner) = 'object' and pg_column_size(banner) < 300),
  add column rating integer not null default 1000 check (rating between 100 and 5000), add column battles integer not null default 0, add column wins integer not null default 0,
  add column best smallint not null default 0 check (best between 0 and 5), -- the highest rank it ever held after a battle
  add column season integer, add column bot boolean not null default false;
update private.clans c set side = (select p.side from private.clan_members m join private.players p using (user_id) where m.clan = c.id and m.leads);
update private.clans set side = 'dawn' where side is null; alter table private.clans alter column side set not null;

-- One clan to fight for, and how. It goes when somebody leaves the clan. since: the Monday it counts from.
create table private.clan_marches (
  user_id uuid not null primary key, clan uuid not null, way text not null default 'melee' check (way in ('melee', 'ranged', 'magic')), since date not null,
  foreign key (clan, user_id) references private.clan_members (clan, user_id) on delete cascade
);
create index clan_marches_clan on private.clan_marches (clan);
create table private.battles (
  id        uuid        primary key default gen_random_uuid(),
  week      date        not null,
  dawn      uuid        references private.clans (id) on delete set null,
  maw       uuid        references private.clans (id) on delete set null,
  cards     jsonb       not null, -- both clans as they were: name, banner, rating, bot
  seed      integer     not null default floor(random() * 2000000000)::integer,
  armies    jsonb, -- who fought and how strong. People are kept by their id, so a name is always the one of today and goes with the account. Thrown out after ten weeks
  fight     integer, -- the FIGHT of battle.ts it was fought with
  won       smallint    check (won in (0, 1)), -- 0 the Unbroken, 1 the Relentless
  sizes     jsonb, -- how many came, and how many were left
  after     jsonb, -- both ratings after it
  fought_at timestamptz
);
create index battles_dawn on private.battles (dawn, week); create index battles_maw on private.battles (maw, week); create index battles_open on private.battles (week) where fought_at is null;
-- What somebody's week looked like: full days, and how many are usual for them. Numbers only, sent by the app of whoever marches.
create table private.clan_weeks (
  user_id uuid not null references private.players (user_id) on delete cascade, week date not null, clan uuid not null references private.clans (id) on delete cascade,
  done numeric(3,1) not null check (done between 0 and 7), usual numeric(3,1) not null check (usual between 1 and 7), primary key (user_id, week)
);
create index clan_weeks_clan on private.clan_weeks (clan, week);
create table private.fighters (
  battle uuid not null references private.battles (id) on delete cascade, user_id uuid not null references private.players (user_id) on delete cascade, side smallint not null check (side in (0, 1)), primary key (battle, user_id)
);
create index fighters_user on private.fighters (user_id);
alter table private.clan_marches enable row level security; alter table private.battles enable row level security; alter table private.clan_weeks enable row level security; alter table private.fighters enable row level security;
insert into backup.what (n, tab, owner) values (33, 'private.battles', null), (34, 'private.clan_marches', 'user_id'), (35, 'private.clan_weeks', 'user_id'), (36, 'private.fighters', 'user_id');

-- The clock, in one place, so the tests can turn it.
create function private.war_now() returns timestamptz language sql stable set search_path = '' as $$ select now() $$;
create function private.war_week() returns date language sql stable set search_path = '' as $$ select date_trunc('week', private.war_now() at time zone 'utc')::date $$;
create function private.war_at(week date) returns timestamptz language sql immutable set search_path = '' as $$ select (week + 6 + time '10:00') at time zone 'utc' $$; -- by then Saturday is over everywhere
create function private.ms(t timestamptz) returns bigint language sql immutable set search_path = '' as $$ select (extract(epoch from t) * 1000)::bigint $$;
-- Eight weeks each. The first one began on Monday 28 December 2026.
create function private.season_of(week date) returns integer language sql immutable set search_path = '' as $$ select floor((week - date '2026-12-28') / 56.0)::integer + 1 $$;
-- Iron, Bronze, Silver, Gold, Obsidian, Undying. The same as RANKS in src/game/rules/war.ts (tested).
create function private.clan_rank(rating integer) returns smallint language sql immutable set search_path = '' as $$ select (case when rating >= 1600 then 5 when rating >= 1450 then 4 when rating >= 1300 then 3 when rating >= 1150 then 2 when rating >= 1000 then 1 else 0 end)::smallint $$;
create function private.clan_card(which uuid) returns jsonb language sql stable set search_path = '' as $$ select jsonb_build_object('name', name, 'banner', banner, 'rating', rating, 'battles', battles, 'bot', bot) from private.clans where id = which $$;

-- What a banner may show. Each part is a number, its place in the lists of src/game/rules/banner.ts. Some are won with battles, whether they were won or lost: OPENS there has the same numbers (tested).
create function private.banner_opens(part text, n integer) returns integer language sql immutable set search_path = '' as $$
  select case part when 'emblem' then (array[0, 0, 0, 0, 1, 3, 5, 8, 12])[n + 1] when 'pattern' then (array[0, 0, 0, 2, 4, 6])[n + 1] when 'shape' then (array[0, 0, 0, 0])[n + 1] when 'field' then (array[0, 0, 0, 0, 0, 0, 0])[n + 1] when 'second' then (array[0, 0, 0, 0, 0, 0, 0])[n + 1] end
$$;
create function public.clan_banner(which uuid, banner jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare part text; n integer; had integer; clean jsonb := '{}';
begin
  perform private.clan_led(which); select c.battles into had from private.clans c where c.id = which;
  foreach part in array array['shape', 'field', 'second', 'pattern', 'emblem'] loop
    if coalesce(clan_banner.banner ->> part, '') !~ '^[0-9]$' then raise exception 'bad_banner'; end if;
    n := (clan_banner.banner ->> part)::integer; if private.banner_opens(part, n) is null then raise exception 'bad_banner'; end if;
    if private.banner_opens(part, n) > had then raise exception 'banner_locked'; end if;
    clean := clean || jsonb_build_object(part, n);
  end loop;
  update private.clans c set banner = clean where c.id = which;
end $$;

-- Marching for a clan, or no longer. Only whoever is on the clan's side can. Somebody who changes the clan in the middle of a week marches with the new one from Monday on, so nobody hops to where they are needed.
create function public.clan_march(which uuid, yes boolean, way text default 'melee') returns void language plpgsql security definer set search_path = '' as $$
declare who uuid := private.clan_me(); w date := private.war_week(); had private.clan_marches; last uuid;
begin
  if not exists (select 1 from private.clan_members where clan = which and user_id = who) then raise exception 'not_member'; end if;
  if not yes then delete from private.clan_marches where user_id = who and clan = which; return; end if;
  if way is null or way not in ('melee', 'ranged', 'magic') then raise exception 'bad_way'; end if;
  if (select side from private.players where user_id = who) <> (select side from private.clans where id = which) then raise exception 'other_side'; end if;
  select * into had from private.clan_marches where user_id = who; if had.clan = which then update private.clan_marches m set way = clan_march.way where m.user_id = who; return; end if;
  select clan into last from private.clan_weeks where user_id = who and week = w;
  insert into private.clan_marches (user_id, clan, way, since) values (who, which, clan_march.way, case when (had.clan is null or had.since > w) and coalesce(last, which) = which and private.war_now() < private.war_at(w) then w else w + 7 end)
    on conflict (user_id) do update set clan = excluded.clan, way = excluded.way, since = excluded.since;
end $$;

-- Who marches with a clan in a week, on its own side.
create function private.marching(which uuid, w date) returns setof uuid language sql stable set search_path = '' as $$
  select m.user_id from private.clan_marches m join private.clans c on c.id = m.clan join private.players p on p.user_id = m.user_id where m.clan = which and m.since <= w and p.side = c.side
$$;

-- Clans of bots stand in where there is nobody to meet. They are marked as such everywhere, and each keeps its rating, so there is always one near.
create function private.bot_clans() returns void language plpgsql set search_path = '' as $$
begin
  if not private.bots_count() or exists (select 1 from private.clans where bot) then return; end if;
  insert into private.clans (name, side, rating, bot, battles, banner) select x.name, x.side, x.rating, true, 99, jsonb_build_object('shape', x.shape, 'field', x.field, 'second', x.second, 'pattern', x.pattern, 'emblem', x.emblem) from (values
    ('Lantern Watch', 'dawn', 920, 2, 2, 6, 1, 3), ('Stonebridge Guard', 'dawn', 1040, 3, 3, 5, 5, 4), ('Winter Vow', 'dawn', 1170, 1, 4, 0, 2, 2), ('Oath of Oaks', 'dawn', 1310, 0, 0, 6, 3, 1), ('Dawn Wardens', 'dawn', 1460, 1, 6, 1, 4, 8), ('Last Rampart', 'dawn', 1610, 0, 1, 6, 4, 5),
    ('Ash Walkers', 'maw', 920, 0, 4, 1, 1, 5), ('Black Tusk', 'maw', 1040, 1, 3, 0, 5, 3), ('Gravel Teeth', 'maw', 1170, 2, 2, 3, 3, 7), ('Red Hunger', 'maw', 1310, 3, 0, 3, 2, 1), ('Nightjaw', 'maw', 1460, 1, 6, 0, 4, 2), ('Endless Horde', 'maw', 1610, 0, 1, 2, 5, 8)
  ) x (name, side, rating, shape, field, second, pattern, emblem);
end $$;

-- Matches every clan that marches and has no battle this week yet: the closest rating on the other side, about as many people, and not one of the last three it met. One lock, so two calls never match a clan twice.
create function private.war_pair() returns void language plpgsql set search_path = '' as $$
declare w date := private.war_week(); c record; foe uuid;
begin
  if private.war_now() >= private.war_at(w) and not exists (select 1 from private.clans where season < private.season_of(w)) then return; end if;
  perform pg_advisory_xact_lock(827364);
  -- What is still to be fought comes first, because it changes the ratings. Should that not happen, the week begins without it.
  if exists (select 1 from private.battles where fought_at is null and week < w) and private.war_now() < (w + time '12:00') at time zone 'utc' then return; end if;
  update private.clans set rating = 1000 + round((rating - 1000) * 0.75), season = private.season_of(w) where season < private.season_of(w); -- a new season: a quarter of the way back to the middle
  if private.war_now() >= private.war_at(w) then return; end if;
  update private.battles set armies = null where armies is not null and week < w - 70; delete from private.clan_weeks where week < w - 70;
  perform private.bot_clans();
  for c in select x.*, (select count(*) from private.marching(x.id, w)) as size from private.clans x where not x.bot and exists (select 1 from private.marching(x.id, w)) and not exists (select 1 from private.battles b where b.week = w and x.id in (b.dawn, b.maw)) order by x.rating desc, x.id loop
    if exists (select 1 from private.battles b where b.week = w and c.id in (b.dawn, b.maw)) then continue; end if; -- somebody before it took it
    select x.id into foe from private.clans x where not x.bot and x.side <> c.side and abs(x.rating - c.rating) <= 150 and exists (select 1 from private.marching(x.id, w)) and not exists (select 1 from private.battles b where b.week = w and x.id in (b.dawn, b.maw))
      and not exists (select 1 from private.battles b where b.week >= w - 21 and x.id in (b.dawn, b.maw) and c.id in (b.dawn, b.maw)) order by abs(x.rating - c.rating) + 10 * abs((select count(*) from private.marching(x.id, w)) - c.size), x.id limit 1;
    if foe is null and private.bots_count() then
      select x.id into foe from private.clans x where x.bot and x.side <> c.side order by abs(x.rating - c.rating) + case when exists (select 1 from private.battles b where b.week >= w - 7 and x.id in (b.dawn, b.maw) and c.id in (b.dawn, b.maw)) then 90 else 0 end, x.id limit 1;
    end if;
    if foe is null then continue; end if; -- a week of rest, unless somebody turns up
    insert into private.battles (week, dawn, maw, cards) select w, x.d, x.m, jsonb_build_array(private.clan_card(x.d), private.clan_card(x.m)) from (select case c.side when 'dawn' then c.id else foe end as d, case c.side when 'dawn' then foe else c.id end as m) x;
  end loop;
end $$;

-- One number from 0 to 1 that only depends on these words.
create function private.dice(t text) returns numeric language sql immutable set search_path = '' as $$ select ('x' || substr(md5(t), 1, 7))::bit(28)::integer / 268435456.0 $$;
-- What a hero brings: from 0.94 for a new one to 1.06 for a legend, close together on purpose. The week is worth far more: 0.6 for hardly anything up to 1 for as many full days as usual.
create function private.hero_might(p private.players) returns numeric language sql stable set search_path = '' as $$ select 0.94 + 0.12 * least(1, greatest(0, log(greatest(1, private.renown(p.power, 0)) / 100.0) / 2.4)) $$;
-- One side of a battle. Whoever had a full day in the week marches. Common soldiers fill it up to eight, as good as those they follow.
create function private.war_army(battle uuid, n integer) returns jsonb language plpgsql stable set search_path = '' as $$
declare b private.battles; c private.clans; own uuid; foe uuid; army jsonb; size integer; mean numeric; folk text[] := case n when 0 then array['human', 'dwarf', 'elf'] else array['orc', 'goblin', 'ogre'] end; ways text[] := array['melee', 'ranged', 'magic'];
begin
  select * into b from private.battles where id = battle; own := case n when 0 then b.dawn else b.maw end; foe := case n when 0 then b.maw else b.dawn end; select * into c from private.clans where id = own;
  if c.bot then
    size := greatest(3, least(30, (select count(*) from private.clan_weeks d where d.clan = foe and d.week = b.week and d.done >= 1 and d.user_id in (select private.marching(foe, b.week)))));
    select coalesce(jsonb_agg(jsonb_build_object('u', x.user_id, 'r', x.race, 'w', x.worn, 's', ways[1 + floor(private.dice(x.user_id::text || b.week) * 3)::integer], 'b', true, 'm', round(x.hero * (0.6 + 0.4 * least(1, greatest(0.2, 0.55 + (c.rating - 1000) / 600.0 * 0.45 + (private.dice(battle::text || x.user_id) - 0.5) * 0.2))), 3)) order by x.o), '[]'::jsonb) into army
      from (select p.user_id, p.race, p.worn, private.hero_might(p) as hero, private.dice(battle::text || p.user_id || 'o') as o from private.players p join private.bots using (user_id) where p.side = c.side order by 5 limit size) x;
  else
    select coalesce(jsonb_agg(jsonb_build_object('u', p.user_id, 'r', p.race, 'w', p.worn, 's', h.way, 'm', round(private.hero_might(p) * (0.6 + 0.4 * least(1, d.done / d.usual)), 3)) order by private.dice(battle::text || p.user_id)), '[]'::jsonb) into army
      from private.clan_marches h join private.clan_weeks d on d.user_id = h.user_id and d.clan = h.clan and d.week = b.week join private.players p on p.user_id = h.user_id where h.clan = own and h.since <= b.week and p.side = c.side and d.done >= 1;
  end if;
  size := jsonb_array_length(army); select avg((x ->> 'm')::numeric) into mean from jsonb_array_elements(army) x;
  return army || coalesce((select jsonb_agg(jsonb_build_object('r', folk[1 + floor(private.dice(battle::text || n || i) * 3)::integer], 'w', '{}'::jsonb, 's', ways[1 + i % 3], 'm', round(coalesce(0.8 * mean, 0.5), 3))) from generate_series(size + 1, 8) i), '[]'::jsonb);
end $$;

-- For the edge function: what has to be fought by now, and what came of it. A battle is settled once, whoever asks first.
create function private.war_due() returns table (id uuid, seed integer, armies jsonb) language sql stable set search_path = '' as $$
  select b.id, b.seed, jsonb_build_array(private.war_army(b.id, 0), private.war_army(b.id, 1)) from private.battles b where b.fought_at is null and private.war_now() >= private.war_at(b.week) order by b.week, b.id limit 40
$$;
create function private.war_settle(battle uuid, with_fight integer, with_armies jsonb, winner integer, standing jsonb) returns boolean language plpgsql set search_path = '' as $$
declare b private.battles; c private.clans[]; one private.clans; came integer[]; r integer[]; k numeric; e numeric; i integer; gain numeric;
begin
  select * into b from private.battles where id = battle for update; if b.id is null or b.fought_at is not null or private.war_now() < private.war_at(b.week) then return false; end if;
  for i in 1..2 loop
    select * into one from private.clans where id = case i when 1 then b.dawn else b.maw end for update; c[i] := one;
    came[i] := (select count(*) from jsonb_array_elements(with_armies -> (i - 1)) x where x ? 'u'); r[i] := coalesce(c[i].rating, (b.cards -> (i - 1) ->> 'rating')::integer);
  end loop;
  b.cards := jsonb_build_array(coalesce(private.clan_card(b.dawn), b.cards -> 0), coalesce(private.clan_card(b.maw), b.cards -> 1));
  for i in 1..2 loop
    if c[i].id is null or c[i].bot or came[i] = 0 then b.after := coalesce(b.after, '[]'::jsonb) || to_jsonb(r[i]); continue; end if; -- staying at home costs nothing
    -- As in chess: a win against a stronger clan is worth more. The first five count double, a clan of bots or one that did not turn up half.
    e := 1 / (1 + power(10::numeric, (r[3 - i] - r[i]) / 400.0)); k := 32 * case when c[i].battles < 5 then 2 else 1 end * case when coalesce(c[3 - i].bot, false) or came[3 - i] = 0 then 0.5 else 1 end;
    gain := round(k * ((winner = i - 1)::integer - e)); if gain = 0 then gain := case when winner = i - 1 then 1 else -1 end; end if;
    update private.clans x set rating = greatest(400, x.rating + gain::integer), battles = x.battles + 1, wins = x.wins + (winner = i - 1)::integer, season = private.season_of(b.week), best = greatest(x.best, private.clan_rank(greatest(400, x.rating + gain::integer))) where x.id = c[i].id;
    b.after := coalesce(b.after, '[]'::jsonb) || to_jsonb(greatest(400, r[i] + gain::integer));
  end loop;
  update private.battles set cards = b.cards, armies = with_armies, fight = with_fight, won = winner, after = b.after, sizes = jsonb_build_object('came', to_jsonb(came), 'left', standing), fought_at = private.war_now() where id = battle;
  insert into private.fighters (battle, user_id, side) select battle, (x ->> 'u')::uuid, s.n from (values (0), (1)) s (n), jsonb_array_elements(with_armies -> s.n) x where x ? 'u' and not x ? 'b' and exists (select 1 from private.players p where p.user_id = (x ->> 'u')::uuid) on conflict do nothing;
  return true;
end $$;

-- Everything the clan page and the app need to know about battles, and where the week of whoever marches is handed in: { week, done, usual }.
create function public.clan_war(numbers jsonb default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare who uuid := auth.uid(); w date := private.war_week(); s integer;
begin
  if who is null then raise exception 'sign_in'; end if;
  if numbers ->> 'week' = w::text and private.war_now() < private.war_at(w) then
    insert into private.clan_weeks (user_id, week, clan, done, usual) select who, w, m.clan, least(7, greatest(0, (numbers ->> 'done')::numeric)), least(7, greatest(1, (numbers ->> 'usual')::numeric)) from private.clan_marches m where m.user_id = who and m.since <= w
      on conflict (user_id, week) do update set clan = excluded.clan, done = excluded.done, usual = excluded.usual;
  end if;
  perform private.war_pair(); s := private.season_of(w);
  return jsonb_build_object('week', w, 'at', private.ms(private.war_at(w)), 'now', private.ms(private.war_now()), 'season', s, 'ends', private.ms((date '2026-12-28' + s * 56)::timestamp at time zone 'utc'),
    'due', exists (select 1 from private.battles b where b.fought_at is null and private.war_now() >= private.war_at(b.week)),
    'march', (select jsonb_build_object('clan', m.clan, 'way', m.way, 'now', m.since <= w) from private.clan_marches m where m.user_id = who),
    'clans', coalesce((select jsonb_object_agg(m.clan, jsonb_build_object(
      'marching', (select coalesce(jsonb_agg(p.name order by p.name), '[]'::jsonb) from private.players p where p.user_id in (select private.marching(m.clan, w))),
      'battles', (select coalesce(jsonb_agg(x.row order by x.week desc), '[]'::jsonb) from (select b.week, jsonb_build_object('id', b.id, 'week', b.week, 'side', (b.maw is not distinct from m.clan)::integer, 'cards', case when b.fought_at is null then jsonb_build_array(coalesce(private.clan_card(b.dawn), b.cards -> 0), coalesce(private.clan_card(b.maw), b.cards -> 1)) else b.cards end,
          'marching', (select count(*) from private.marching(case when b.maw = m.clan then b.dawn else b.maw end, b.week)), 'won', b.won, 'fight', case when b.armies is not null then b.fight end, 'sizes', b.sizes, 'after', b.after) as row
        from private.battles b where m.clan in (b.dawn, b.maw) order by b.week desc limit 8) x))) from private.clan_members m where m.user_id = who), '{}'::jsonb),
    'past', coalesce((select jsonb_agg(jsonb_build_object('week', b.week, 'season', private.season_of(b.week), 'won', b.won = f.side, 'rank', private.clan_rank((b.after ->> f.side)::integer),
        'end', case when private.season_of(b.week) < s then (select private.clan_rank((z.after ->> f.side)::integer) from private.battles z where z.fought_at is not null and private.season_of(z.week) = private.season_of(b.week) and case f.side when 0 then z.dawn = b.dawn else z.maw = b.maw end order by z.week desc limit 1) end) order by b.week)
      from private.fighters f join private.battles b on b.id = f.battle where f.user_id = who and b.week >= w - 140), '[]'::jsonb));
end $$;

-- A battle to watch, for the members of both clans. Names are those of today, and whoever is gone fights on as a common soldier.
create function public.clan_replay(which uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare b private.battles;
begin
  if auth.uid() is null then raise exception 'sign_in'; end if;
  select * into b from private.battles where id = which and exists (select 1 from private.clan_members m where m.user_id = auth.uid() and m.clan in (dawn, maw)); if b.armies is null then raise exception 'no_battle'; end if;
  return jsonb_build_object('fight', b.fight, 'seed', b.seed, 'won', b.won, 'armies', (select jsonb_agg((select jsonb_agg(x.f - 'u' || jsonb_build_object('n', coalesce((select p.name from private.players p where p.user_id = (x.f ->> 'u')::uuid), ''), 'me', x.f ->> 'u' = auth.uid()::text) order by x.o) from jsonb_array_elements(a.l) with ordinality x (f, o)) order by a.n) from jsonb_array_elements(b.armies) with ordinality a (l, n)));
end $$;

-- The clans that have fought, best first, and the caller's own.
create function public.clan_ranks(only_side text default null) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'sign_in'; end if;
  return (with l as (select c.*, rank() over (order by c.rating desc) as place, exists (select 1 from private.clan_members m where m.clan = c.id and m.user_id = auth.uid()) as mine from private.clans c where (case when c.bot then private.bots_count() else c.battles > 0 end) and (only_side is null or c.side = only_side))
    select coalesce(jsonb_agg(private.clan_card(l.id) || jsonb_build_object('id', l.id, 'side', l.side, 'place', l.place, 'wins', l.wins, 'members', private.clan_size(l.id), 'mine', l.mine) order by l.place, l.made_at), '[]'::jsonb) from l where l.place <= 50 or l.mine);
end $$;

-- As before, and with the banner, the side and how the clan stands.
create or replace function public.clans() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare who uuid := auth.uid();
begin
  if who is null then raise exception 'sign_in'; end if;
  return jsonb_build_object(
    'mine', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'code', c.code, 'leads', m.leads, 'members', private.clan_size(c.id), 'side', c.side, 'banner', c.banner, 'rating', c.rating, 'battles', c.battles, 'wins', c.wins, 'best', c.best,
      'leader', (select p.name from private.clan_members l join private.players p using (user_id) where l.clan = c.id and l.leads)) order by m.leads desc, m.joined_at)
      from private.clan_members m join private.clans c on c.id = m.clan where m.user_id = who), '[]'::jsonb),
    'calls', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'members', private.clan_size(c.id), 'side', c.side, 'banner', c.banner, 'rating', c.rating, 'battles', c.battles, 'by', p.name) order by k.at desc)
      from private.clan_calls k join private.clans c on c.id = k.clan join private.players p on p.user_id = k.by_user where k.user_id = who and k.state = 'asked' and not private.blocked(who, k.by_user)), '[]'::jsonb));
end $$;
create or replace function public.clan_look(invite text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'sign_in'; end if;
  return (select jsonb_build_object('id', c.id, 'name', c.name, 'members', private.clan_size(c.id), 'side', c.side, 'banner', c.banner, 'rating', c.rating, 'battles', c.battles, 'in', exists (select 1 from private.clan_members where clan = c.id and user_id = auth.uid()),
    'leader', (select p.name from private.clan_members l join private.players p using (user_id) where l.clan = c.id and l.leads))
    from private.clans c where c.code = lower(invite) and not c.bot and not exists (select 1 from private.clan_calls k where k.clan = c.id and k.user_id = auth.uid() and k.state = 'removed'));
end $$;
-- A clan fights for the side its founder is on.
create or replace function public.clan_make(wanted text) returns uuid language plpgsql security definer set search_path = '' as $$
declare who uuid := private.clan_me(); problem text := private.clan_name_problem(wanted); made uuid;
begin
  if problem is not null then raise exception '%', problem; end if;
  if exists (select 1 from private.clan_members where user_id = who and leads) then raise exception 'one_clan'; end if;
  perform private.clan_room(who);
  insert into private.clans (name, side) select wanted, p.side from private.players p where p.user_id = who returning id into made;
  insert into private.clan_members (clan, user_id, leads) values (made, who, true);
  return made;
exception when unique_violation then raise exception 'one_clan';
end $$;
-- Clans that fight are seen by everyone, so everyone can report their names.
create or replace function public.clan_report(which uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'sign_in'; end if;
  if (select count(*) from private.reports where by_user = auth.uid() and sent_at > now() - interval '1 day') >= 20 then raise exception 'too_many'; end if;
  insert into private.reports (by_user, player, name) select auth.uid(), m.user_id, 'Clan: ' || c.name from private.clans c join private.clan_members m on m.clan = c.id and m.leads
  where c.id = which and m.user_id <> auth.uid() and (c.battles > 0 or exists (select 1 from private.battles b where c.id in (b.dawn, b.maw)) or exists (select 1 from private.clan_members x where x.clan = which and x.user_id = auth.uid()) or exists (select 1 from private.clan_calls k where k.clan = which and k.user_id = auth.uid())) on conflict do nothing;
end $$;

-- As before, and whoever leaves is taken out of the armies, here and in the copies.
create or replace function public.delete_account() returns void
language plpgsql security definer set search_path = '' as $$
declare me text := auth.uid()::text; nobody text := '00000000-0000-0000-0000-000000000000';
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  delete from backup.copies where who = auth.uid();
  update backup.copies c set rows = coalesce((select jsonb_agg(r) from jsonb_array_elements(c.rows) r where me is distinct from coalesce(r ->> 'asked', r ->> 'player')), '[]'::jsonb)
    where c.tab in ('private.friends', 'private.blocks') and c.rows::text like '%' || me || '%';
  update backup.copies c set rows = (select jsonb_agg(case when r ->> 'by_user' = me then r || '{"by_user": null}' else r end) from jsonb_array_elements(c.rows) r) where c.tab = 'private.clan_calls' and c.rows::text like '%' || me || '%';
  update backup.copies c set rows = replace(c.rows::text, me, nobody)::jsonb where c.tab = 'private.battles' and c.rows::text like '%' || me || '%';
  update private.battles b set armies = replace(b.armies::text, me, nobody)::jsonb where b.id in (select battle from private.fighters where user_id = auth.uid());
  delete from backup.copies where rows = '[]'::jsonb;
  delete from auth.users where id = auth.uid();
end $$;

revoke all on all functions in schema private from public, anon, authenticated;
revoke all on private.clan_marches, private.battles, private.clan_weeks, private.fighters from public, anon, authenticated;
do $$ declare f text; begin
  foreach f in array array['clan_banner(uuid, jsonb)', 'clan_march(uuid, boolean, text)', 'clan_war(jsonb)', 'clan_replay(uuid)', 'clan_ranks(text)'] loop
    execute format('revoke all on function public.%s from public, anon', f); execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
