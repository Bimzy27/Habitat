-- How full a player's Book of Deeds is: the highest of its marks, in percent. It shows as a seal beside the name.
alter table private.players add column book smallint not null default 0 check (book between 0 and 100);

-- The same as before, with the book. An older app does not send it, and then it stays as it was.
create or replace function private.write_player(who uuid, p jsonb) returns void language plpgsql set search_path = '' as $$
begin
  update private.players set
    race = coalesce(p ->> 'race', race), style = coalesce(p ->> 'style', style),
    level = coalesce((p ->> 'level')::integer, level), power = coalesce((p ->> 'power')::bigint, power), wave = coalesce((p ->> 'wave')::integer, wave),
    streak = coalesce((p ->> 'streak')::integer, streak), best = greatest(coalesce((p ->> 'best')::integer, best), coalesce((p ->> 'streak')::integer, 0)),
    streak_ends = least(coalesce((p ->> 'ends')::timestamptz, streak_ends), now() + interval '15 days'),
    worn = case when jsonb_typeof(p -> 'worn') = 'object' then p -> 'worn' else worn end, book = coalesce((p ->> 'book')::smallint, book), seen_at = now()
  where user_id = who;
end $$;

-- Starting over closes the book too.
create or replace function private.reset_player() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and old.data is not distinct from new.data then return null; end if;
  update private.players set level = 1, power = 0, wave = 1, streak = 0, best = 0, streak_ends = now(), worn = '{}', book = 0 where user_id = new.user_id;
  delete from private.days where user_id = new.user_id;
  return null;
end $$;

-- The same board as before, with the book on every card.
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
      'streak', r.days, 'best', r.best, 'renown', r.renown, 'worn', r.worn, 'book', r.book, 'joined', r.joined_at, 'me', r.user_id = auth.uid(), 'bot', r.bot) as card
    from ranked r
  )
  select case when auth.uid() is null then null else jsonb_build_object(
    'rows', coalesce((select jsonb_agg(c.card order by c.place, c.joined_at) from (select * from cards order by place, joined_at limit 100) c), '[]'::jsonb),
    'me', (select jsonb_build_object('name', s.name, 'listed', s.listed, 'side', s.side, 'race', s.race, 'style', s.style, 'level', s.level, 'power', s.power, 'wave', s.wave, 'streak', s.days, 'best', s.best, 'renown', s.renown, 'worn', s.worn, 'book', s.book, 'joined', s.joined_at, 'me', true,
      'place', (select c.place from cards c where c.me)) from scored s where s.user_id = auth.uid()),
    'sides', (select jsonb_object_agg(x.side, jsonb_build_object('players', x.n, 'renown', x.total)) from (select side, count(*) as n, sum(renown) as total from scored where listed group by side) x)
  ) end
$$;
