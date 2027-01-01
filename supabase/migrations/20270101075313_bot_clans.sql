-- Clans of bots stand in for a missing enemy with a switch of their own, because bots on the leaderboard are off since real players came. Without them a clan could wait for weeks.
-- On the ranking of clans they still show only together with the other bots. To stop them: update private.switches set on_now = false where name = 'bot_clans'.
insert into private.switches values ('bot_clans', true);
create function private.bot_clans_on() returns boolean language sql stable set search_path = '' as $$ select coalesce((select on_now from private.switches where name = 'bot_clans'), false) $$;
revoke all on function private.bot_clans_on() from public, anon, authenticated;
do $$ begin
  execute replace(pg_get_functiondef('private.war_pair()'::regprocedure), 'private.bots_count()', 'private.bot_clans_on()');
  execute replace(pg_get_functiondef('private.bot_clans()'::regprocedure), 'private.bots_count()', 'private.bot_clans_on()');
end $$;
