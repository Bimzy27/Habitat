-- Limits on what one account can write into the statistics: days of the last 400 only, and a version that looks like one. What the app sends fits, so every released version goes on as before.
create or replace function public.log_days(days jsonb) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'sign_in'; end if;
  if jsonb_typeof(days) is distinct from 'array' or jsonb_array_length(days) > 100 then raise exception 'too_many'; end if;
  if exists (select 1 from private.private_players where user_id = auth.uid()) then return; end if;
  insert into private.days as d (user_id, day, n, due, done, effort, flame, streak, level, power, wave, climb, rank, items, opened, waiting, gold, app, platform)
  select auth.uid(), x.day, x.n, x.due, x.done, x.effort, x.flame, x.streak, x.level, x.power, x.wave, x.climb, x.rank, x.items, x.opened, x.waiting, x.gold, case when x.app ~ '^[0-9A-Za-z.+-]{1,20}$' then x.app else '' end, coalesce(x.platform, '')
  from jsonb_to_recordset(days) as x (day date, n integer, due smallint, done smallint, effort smallint, flame smallint, streak integer, level integer, power bigint, wave integer, climb integer, rank smallint, items integer, opened integer, waiting integer, gold bigint, app text, platform text)
  where x.day between current_date - 400 and (now() + interval '14 hours')::date
  on conflict (user_id, day) do update set n = excluded.n, due = excluded.due, done = excluded.done, effort = excluded.effort, flame = excluded.flame, streak = excluded.streak, level = excluded.level, power = excluded.power, wave = excluded.wave, climb = excluded.climb,
    rank = excluded.rank, items = excluded.items, opened = excluded.opened, waiting = excluded.waiting, gold = excluded.gold, app = excluded.app, platform = excluded.platform, seen_at = now();
end $$;

-- Supabase gives everybody rights on whatever is made in the schema public. From now on nobody gets any by themselves, and a migration has to say who may do what.
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on functions from anon, authenticated;
