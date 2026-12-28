-- The dungeons' shared boss. Every week both sides fight one each, and whichever side wears down more of its own wins. Only sums ever leave this file: how much
-- a side has done and how many took part, never who. Damage is worked out here from the player's entry on the leaderboard, so a device only says which dungeon it was and how well it went.
create table private.raids (
  week    date   not null, -- its Monday, in UTC
  side    text   not null check (side in ('dawn', 'maw')),
  health  bigint not null check (health > 0),
  primary key (week, side)
);
create table private.strikes (
  user_id uuid     not null references auth.users (id) on delete cascade,
  at      bigint   not null, -- when the run ended on the device, in milliseconds. It names the run, so sending it again changes nothing
  week    date     not null,
  side    text     not null check (side in ('dawn', 'maw')), -- the side at that moment. Changing sides later leaves it where it was dealt
  door    smallint not null check (door in (1, 3, 7, 30)), -- the streak that dungeon asks for
  score   smallint not null check (score between 0 and 100),
  damage  bigint   not null check (damage > 0),
  primary key (user_id, at)
);
create index strikes_week on private.strikes (week, side);
alter table private.raids enable row level security; alter table private.strikes enable row level security;

create function private.this_week() returns date language sql stable set search_path = '' as $$ select date_trunc('week', now() at time zone 'utc')::date $$;
-- The same as TUNING.dungeons in the app: a harder door makes every blow count for more.
create function private.door_worth(streak integer) returns numeric language sql immutable set search_path = '' as $$ select case when streak >= 30 then 3 when streak >= 7 then 2 when streak >= 3 then 1.4 else 1 end $$;
create function private.bots_count() returns boolean language sql stable set search_path = '' as $$ select coalesce((select on_now from private.switches where name = 'show_bots'), false) $$;

-- The first one to look in a new week wakes both bosses. Each is as tough as the side it faces: what everyone seen in the last two weeks would deal in four runs.
-- So neither numbers nor old heroes decide who wins, only how many turn up, and one more fighter always helps.
create function private.wake_raid() returns void language plpgsql set search_path = '' as $$
begin
  if (select count(*) from private.raids where week = private.this_week()) = 2 then return; end if;
  insert into private.raids (week, side, health)
  select private.this_week(), s.side, greatest(1000, coalesce(round(4 * sum(private.renown(p.power, 0) * private.door_worth(case when p.streak_ends > now() then p.streak else 0 end))), 0))::bigint
  from (values ('dawn'), ('maw')) s (side) left join private.players p on p.side = s.side and p.seen_at > now() - interval '14 days' and (private.bots_count() or not exists (select 1 from private.bots b where b.user_id = p.user_id))
  group by s.side on conflict do nothing;
end $$;

-- How far each side got in each week.
create view private.raid_sides as
  select r.week, r.side, r.health, coalesce(sum(s.damage), 0)::bigint as damage, count(distinct s.user_id) as fighters, coalesce(sum(s.damage), 0) / r.health as share
  from private.raids r left join private.strikes s on s.week = r.week and s.side = r.side and (private.bots_count() or not exists (select 1 from private.bots b where b.user_id = s.user_id)) group by r.week, r.side, r.health;

-- This week's fight, the caller's own part in it, and how the last weeks the caller fought in ended.
create function public.raid() returns jsonb language plpgsql security definer set search_path = '' as $$
declare who uuid := auth.uid(); w date := private.this_week();
begin
  if who is null then raise exception 'sign_in'; end if;
  perform private.wake_raid();
  return jsonb_build_object('week', w, 'ends', extract(epoch from ((w + 7)::timestamp at time zone 'utc')) * 1000,
    'sides', (select jsonb_object_agg(v.side, jsonb_build_object('health', v.health, 'damage', v.damage, 'fighters', v.fighters)) from private.raid_sides v where v.week = w),
    'named', exists (select 1 from private.players where user_id = who),
    'mine', (select jsonb_build_object('damage', coalesce(sum(damage), 0), 'runs', count(*)) from private.strikes where user_id = who and week = w),
    'past', coalesce((select jsonb_agg(jsonb_build_object('week', p.week, 'side', p.side, 'share', round(a.share, 4), 'won', a.share >= b.share, 'damage', p.damage) order by p.week desc) from (
      select distinct on (x.week) x.* from (select week, side, sum(damage) as damage from private.strikes where user_id = who and week < w and week >= w - 56 group by week, side) x order by x.week, x.damage desc
    ) p join private.raid_sides a on a.week = p.week and a.side = p.side join private.raid_sides b on b.week = p.week and b.side <> p.side), '[]'::jsonb));
end $$;

-- Takes the runs of this week. Those already known are passed over, so a device can send them all each time. A door needs its streak: the one on the leaderboard, or the
-- one the app says is held right now, which it may count differently. Both are taken on trust, like everything about the hero.
create function public.raid_strike(hero jsonb, runs jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare who uuid := auth.uid(); w date := private.this_week(); p private.players; days integer; from_ms bigint := extract(epoch from (w::timestamp at time zone 'utc')) * 1000;
begin
  if who is null then raise exception 'sign_in'; end if;
  if jsonb_typeof(runs) is distinct from 'array' or jsonb_array_length(runs) > 100 then raise exception 'too_many'; end if;
  perform private.write_player(who, hero); perform private.wake_raid();
  select * into p from private.players where user_id = who for update;
  if p.user_id is not null then
    days := greatest(case when p.streak_ends > now() then p.streak else 0 end, coalesce((hero ->> 'held')::integer, 0));
    insert into private.strikes (user_id, at, week, side, door, score, damage)
    select who, x.at, w, p.side, x.door, x.score, greatest(1, round(private.renown(p.power, 0) * private.door_worth(x.door) * (0.5 + x.score / 200.0)))::bigint
    from jsonb_to_recordset(runs) as x (at bigint, door smallint, score smallint)
    where x.at >= from_ms and x.at <= extract(epoch from now()) * 1000 + 300000 and days >= x.door
      and not exists (select 1 from private.strikes k where k.user_id = who and k.at = x.at) -- or known ones would use up the limit
    order by x.at limit greatest(0, 100 - (select count(*) from private.strikes where user_id = who and week = w))
    on conflict do nothing;
  end if;
  return public.raid();
end $$;

revoke all on all functions in schema private from public, anon, authenticated;
revoke all on private.raids, private.strikes, private.raid_sides from public, anon, authenticated;
revoke all on function public.raid(), public.raid_strike(jsonb, jsonb) from public, anon;
grant execute on function public.raid(), public.raid_strike(jsonb, jsonb) to authenticated;
