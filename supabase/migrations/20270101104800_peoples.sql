-- Six more peoples: Stoneborn, Whisker and Thornwood for the Unbroken, Minotaur, Troll and Hollow for the Relentless.
-- Nothing changes for apps that do not know them. They show one of them as the first people of its side.
alter table private.players drop constraint players_race_check;
alter table private.players add constraint players_race_check check (race in ('human', 'dwarf', 'elf', 'stoneborn', 'whisker', 'thornwood', 'orc', 'goblin', 'ogre', 'minotaur', 'troll', 'hollow'));
-- The side follows from the people. A trigger says so now, because Postgres 16 cannot change what a column is worked out from.
create function private.side_of(race text) returns text language sql immutable set search_path = '' as $$ select case when race in ('human', 'dwarf', 'elf', 'stoneborn', 'whisker', 'thornwood') then 'dawn' else 'maw' end $$;
create function private.players_side() returns trigger language plpgsql set search_path = '' as $$ begin new.side := private.side_of(new.race); return new; end $$;
alter table private.players alter column side drop expression;
alter table private.players alter column side set not null;
create trigger players_side before insert or update on private.players for each row execute function private.players_side();
revoke all on function private.side_of(text), private.players_side() from public, anon, authenticated;
-- The common soldiers who fill up an army come from all of them too.
create or replace function private.war_army(battle uuid, n integer) returns jsonb language plpgsql stable set search_path = '' as $$
declare b private.battles; c private.clans; own uuid; foe uuid; army jsonb; size integer; mean numeric; folk text[] := case n when 0 then array['human', 'dwarf', 'elf', 'stoneborn', 'whisker', 'thornwood'] else array['orc', 'goblin', 'ogre', 'minotaur', 'troll', 'hollow'] end; ways text[] := array['melee', 'ranged', 'magic'];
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
  return army || coalesce((select jsonb_agg(jsonb_build_object('r', folk[1 + floor(private.dice(battle::text || n || i) * 6)::integer], 'w', '{}'::jsonb, 's', ways[1 + i % 3], 'm', round(coalesce(0.8 * mean, 0.5), 3))) from generate_series(size + 1, 8) i), '[]'::jsonb);
end $$;
