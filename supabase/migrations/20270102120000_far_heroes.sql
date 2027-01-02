-- Heroes grow past what the board could hold: a million billion Power, and everybody beyond it had the same place. Power is a plain number now, as large as the app can count.
-- The app that is live goes on sending and reading the same fields.
alter table private.players drop constraint players_power_check;
alter table private.players alter column power type numeric, add constraint players_power_check check (power between 0 and 1e36);

-- The same sum as before, for larger numbers. The cube root of the largest still fits well into a bigint.
create function private.renown(power numeric, streak integer) returns bigint language sql immutable set search_path = '' as $$
  select round(100 * cbrt((greatest(power, 0) / 100)::double precision) * (1 + least(greatest(streak, 0), 100) / 100.0))::bigint
$$;
drop function private.renown(bigint, integer);
revoke all on function private.renown(numeric, integer) from public, anon, authenticated;

-- A streak is as long as there were days for it, on the server's clock, so a phone with its date moved on brings nobody to the top. since: the day a hero or the first habit began. Older apps
-- do not say, and then it is a day from before there was a game. Two weeks are left over: a week that was kept counts as seven days at once, and clocks differ. Longer ones are cut, never refused.
create function private.days_since(since text) returns integer language plpgsql stable set search_path = '' as $$
declare d date := date '2026-10-01';
begin
  begin d := greatest(d, since::date); exception when others then null; end;
  return greatest(0, current_date - least(d, current_date)) + 15;
end $$;
revoke all on function private.days_since(text) from public, anon, authenticated;

create or replace function private.write_player(who uuid, p jsonb) returns void language plpgsql set search_path = '' as $$
declare most integer := private.days_since(p ->> 'since');
begin
  update private.players set
    race = coalesce(p ->> 'race', race), style = coalesce(p ->> 'style', style),
    level = coalesce((p ->> 'level')::integer, level), power = coalesce(round((p ->> 'power')::numeric), power), wave = coalesce((p ->> 'wave')::integer, wave),
    streak = coalesce(least((p ->> 'streak')::integer, most), streak), best = greatest(coalesce(least((p ->> 'best')::integer, most), best), coalesce(least((p ->> 'streak')::integer, most), 0)),
    streak_ends = least(coalesce((p ->> 'ends')::timestamptz, streak_ends), now() + interval '15 days'),
    worn = case when jsonb_typeof(p -> 'worn') = 'object' then p -> 'worn' else worn end, book = coalesce((p ->> 'book')::smallint, book), seen_at = now()
  where user_id = who;
end $$;
