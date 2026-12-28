-- Stops at the first thing that is wrong. See tools/db.sh.
\set ON_ERROR_STOP on
insert into auth.users (id) select ('00000000-0000-0000-0000-00000000000' || n)::uuid from generate_series(1, 6) n;
insert into private.barred_names values ('darn', false);
create schema t;
create function t.fails(q text, why text) returns void language plpgsql as $$ begin execute q; raise exception 'should have failed: %', q; exception when others then if sqlerrm not like '%' || why || '%' then raise exception 'wanted %, got: % (%)', why, sqlerrm, q; end if; end $$;
create function t.is(what text, got anyelement, want anyelement) returns void language plpgsql as $$ begin if got is distinct from want then raise exception '%: got %, wanted %', what, got, want; end if; end $$;
grant usage on schema t to anon, authenticated, grafana_reader;
create function t.hero(race text, power bigint, streak int, ends interval default '1 day') returns jsonb language sql as $$ select jsonb_build_object('race', race, 'style', 'bow', 'level', 5, 'power', power, 'wave', 60, 'streak', streak, 'best', streak, 'ends', now() + ends, 'worn', '{"weapon":"dawn"}'::jsonb) $$;

set role anon; select t.fails('select public.leaderboard()', 'permission denied'); select t.fails('select public.claim_name(''Abc'', ''{}'')', 'permission denied'); reset role;
set role authenticated;
select t.fails('select * from private.players', 'permission denied'), t.fails('select private.write_player(null, null)', 'permission denied');
select t.fails('select public.claim_name(''Abc'', ''{}'')', 'sign_in');
set request.uid = '00000000-0000-0000-0000-000000000001';
select t.is('nothing yet', public.leaderboard() -> 'me', 'null'::jsonb); select public.save_player(t.hero('elf', 9, 9)); select t.is('no name, no entry', public.leaderboard() ->> 'rows', '[]');
select t.fails(format('select public.claim_name(%L, t.hero(''elf'', 1, 1))', n), 'name_shape') from unnest(array['ab', '1abc', 'has space', 'waytoolongforthisbox', 'nämé', 'a<b>c', '']) n;
select t.fails(format('select public.claim_name(%L, t.hero(''elf'', 1, 1))', n), 'name_barred') from unnest(array['Admin_1', 'Adm1n', 'Mod', 'D4_rn', 'StreakBound']) n;
select public.claim_name('Modest', t.hero('elf', 100, 10)); select public.claim_name('Aria', t.hero('elf', 100, 10));
select t.fails('select public.claim_name(''Other'', t.hero(''elf'', 100, 10))', 'name_wait'); select public.claim_name('ARIA', t.hero('elf', 100, 10));
set request.uid = '00000000-0000-0000-0000-000000000002'; select t.fails('select public.claim_name(''aria'', t.hero(''orc'', 1, 1))', 'name_taken'); select t.fails('select public.claim_name(''Grom'', ''{}'')', 'null value'); select public.claim_name('Grom', t.hero('orc', 800, 0));
set request.uid = '00000000-0000-0000-0000-000000000003'; select public.claim_name('Snik', t.hero('goblin', 100, 50, '-1 hour'));
select t.fails('select public.save_player(''{"race":"dragon"}'')', 'check'), t.fails('select public.save_player(''{"streak":-4}'')', 'check'), t.fails('select public.save_player(jsonb_build_object(''worn'', jsonb_build_object(''a'', (select string_agg(md5(n::text), '''') from generate_series(1, 400) n))))', 'check');
select t.is('order', (select jsonb_agg(x -> 'name') from jsonb_array_elements(public.leaderboard() -> 'rows') x), '["Grom", "ARIA", "Snik"]'::jsonb);
select t.is('a day adds 1%', (select x ->> 'renown' from jsonb_array_elements(public.leaderboard() -> 'rows') x where x ->> 'name' = 'ARIA'), '110');
select t.is('a broken streak is 0, the best stays', (select (x ->> 'streak') || '/' || (x ->> 'best') from jsonb_array_elements(public.leaderboard() -> 'rows') x where x ->> 'name' = 'Snik'), '0/50');
select t.is('by streak', (select jsonb_agg(x -> 'name') from jsonb_array_elements(public.leaderboard('streak') -> 'rows') x), '["ARIA", "Grom", "Snik"]'::jsonb);
select t.is('one side', (select jsonb_agg((x ->> 'place') || (x ->> 'name')) from jsonb_array_elements(public.leaderboard('renown', 'maw') -> 'rows') x), '["1Grom", "2Snik"]'::jsonb);
select t.is('sides', public.leaderboard() -> 'sides', '{"maw": {"renown": 300, "players": 2}, "dawn": {"renown": 110, "players": 1}}'::jsonb);
select t.is('me', public.leaderboard() -> 'me' ->> 'place', '3'); select t.is('no ids', position('00000000-0000' in public.leaderboard()::text), 0);
select public.show_player(false); select t.is('hidden', jsonb_array_length(public.leaderboard() -> 'rows'), 2); select t.is('still mine', public.leaderboard() -> 'me' ->> 'name', 'Snik');
select public.report_player('grom'), public.report_player('Grom'), public.report_player('Snik'), public.report_player('nobody');
-- Starting over. Only the caller's own entry, and only when the reset is a new one.
select public.push_records('[{"key":"reset","data":5,"edited_at":"2026-12-28T00:00:00Z"},{"key":"habit/a","data":null,"edited_at":"2026-12-28T00:00:00Z"}]');
select t.is('reset', (select (x ->> 'name') || (x ->> 'level') || (x ->> 'power') || (x ->> 'best') || (x ->> 'worn') from (select public.leaderboard() -> 'me' as x) q), 'Snik100{}'); select t.is('others stay', (select x ->> 'power' from jsonb_array_elements(public.leaderboard() -> 'rows') x where x ->> 'name' = 'Grom'), '800');
select public.save_player(t.hero('orc', 50, 2)); select public.push_records('[{"key":"reset","data":5,"edited_at":"2026-12-28T00:00:01Z"},{"key":"habit/b","data":1,"edited_at":"2026-12-28T00:00:01Z"}]'); select t.is('same reset again', public.leaderboard() -> 'me' ->> 'power', '50');
reset role; select t.is('one report', count(*), 1::bigint) from private.reports; delete from auth.users where id = '00000000-0000-0000-0000-000000000002'; select t.is('gone with the account', count(*), 0::bigint) from private.players where name = 'Grom';
-- Analytics and bots.
create function t.day(d date, n int, done int) returns jsonb language sql as $$ select jsonb_build_object('day', d, 'n', n, 'due', 4, 'done', done, 'effort', 50, 'flame', 2, 'streak', 3, 'level', 5, 'power', 100, 'wave', 60, 'climb', 0, 'rank', 1, 'items', 9, 'opened', 3, 'waiting', 0, 'gold', 10, 'app', '1.0.0', 'platform', 'web') $$;
select set_config('t.bot', private.bot('steady')::text, false); select t.is('same bot, same account', private.bot('steady')::text, current_setting('t.bot'));
set role authenticated; set request.uid = ''; select t.fails('select public.log_days(''[]'')', 'sign_in'); select t.fails('select private.bot(''x1'')', 'permission denied'), t.fails('select * from private.days', 'permission denied'), t.fails('select * from private.activity', 'permission denied');
select set_config('request.uid', current_setting('t.bot'), false); select public.claim_name('Botsy', t.hero('orc', 900, 1)); select public.log_days(jsonb_build_array(t.day(current_date - 1, 1, 4), t.day(current_date, 2, 1))); select public.log_days(jsonb_build_array(t.day(current_date, 2, 4)));
set request.uid = '00000000-0000-0000-0000-000000000003'; select public.log_days(jsonb_build_array(t.day(current_date, 1, 2))); select t.fails('select public.log_days(jsonb_build_array(t.day(current_date, -1, 2)))', 'check'); select t.fails('select public.log_days(''{}'')', 'too_many');
select t.is('bots are marked', (select jsonb_object_agg(x ->> 'name', x -> 'bot') from jsonb_array_elements(public.leaderboard() -> 'rows') x), '{"ARIA": false, "Botsy": true}'::jsonb);
reset role; select t.is('bots apart from players', (select jsonb_agg(array[bot::text, players::text, kept::text] order by bot) from private.daily where day = current_date), '[["false", "1", "0.50"], ["true", "1", "1.00"]]'::jsonb);
set role grafana_reader; select t.fails('select * from private.' || x, 'permission denied') from unnest(array['days', 'players', 'bots', 'reports', 'barred_names', 'private_players']) x; select t.fails('select * from public.records', 'permission denied'), t.fails('select * from auth.users', 'permission denied'), t.fails('select private.bot(''x'')', 'permission denied'), t.fails('select public.leaderboard()', 'permission denied');
select t.is('the dashboard reads the statistics', count(*) > 0, true) from private.activity; select t.is('and the days', count(*) > 0, true) from private.daily; reset role;
update private.switches set on_now = false where name = 'show_bots'; set role authenticated; select t.is('bots can be hidden', jsonb_array_length(public.leaderboard() -> 'rows'), 1); select t.is('and leave the sums', public.leaderboard() -> 'sides' -> 'maw', null::jsonb);
select t.is('takes part', public.share_days(), true), t.is('leaves', public.share_days(false), false); select public.log_days(jsonb_build_array(t.day(current_date, 1, 2))); reset role; select t.is('forgotten', count(*), 0::bigint) from private.days where user_id = '00000000-0000-0000-0000-000000000003'; set role authenticated; select t.is('comes back', public.share_days(true), true); reset role; delete from auth.users where id = current_setting('t.bot')::uuid; select t.is('a deleted bot leaves nothing', (select count(*) from private.days) + (select count(*) from private.bots), 0::bigint);
\echo All good (database)
