-- Cheers and shared oaths, the board of who was here lately, and what the invited one hears. Runs after players.sql, with people of its own.
insert into auth.users (id, created_at) select ('00000000-0000-0000-0000-0000000000b' || n)::uuid, now() - interval '1 day' * (9 - n) from generate_series(1, 8) n;
create function t.as_(n integer) returns void language sql as $$ select set_config('request.uid', '00000000-0000-0000-0000-0000000000b' || n, false) $$;
-- A week that ends `ago` days before today, as an app sends it: for each day what was kept of two habits.
create function t.week(kept text, ago integer default 0) returns jsonb language sql as $$ select jsonb_build_object('day', (now() at time zone 'utc')::date - ago, 'days', (select jsonb_agg(case c when 'r' then '[0, 0]'::jsonb else jsonb_build_array(c::integer, 2) end order by i) from unnest(string_to_array(kept, null)) with ordinality x (c, i))) $$;
create function t.oath(key text) returns text language sql as $$ select public.bonds() -> 'oaths' -> 0 ->> key $$;
set role anon; select t.fails('select public.bonds()', 'permission denied'), t.fails('select public.cheer(''abc'', 0)', 'permission denied'), t.fails('select public.ask_oath(''abc'')', 'permission denied'); reset role;
set role authenticated; select t.fails('select * from private.cheers', 'permission denied'), t.fails('select * from private.oaths', 'permission denied'), t.fails('select * from private.oath_days', 'permission denied'), t.fails('select private.oath_state(null, null, null)', 'permission denied'), t.fails('select private.note_days(null)', 'permission denied');
select t.as_(n), public.claim_name('Bond_' || n, t.hero('elf', 500, 3)) from generate_series(1, 8) n;
select t.as_(1); select public.ask_friend('Bond_' || n) from generate_series(2, 8) n; select t.as_(n), public.answer_friend('Bond_1', true) from generate_series(2, 7) n;

-- A cheer: for friends, after something was kept, once for each of their days, and never from a made-up day.
select t.as_(1); select t.fails('select public.cheer(''Bond_2'', 0)', 'no_cheer'), t.fails('select public.cheer(''Bond_8'', 0)', 'no_friend'), t.fails('select public.cheer(''Bond_1'', 0)', 'no_friend');
select t.as_(2); select public.share_progress(t.week('2220000'), '[]'); select t.as_(1); select t.fails('select public.cheer(''Bond_2'', 0)', 'no_cheer');
select t.as_(2); select public.share_progress(t.week('2222221', -9), '[]'); select t.as_(1); select t.fails('select public.cheer(''Bond_2'', 0)', 'no_cheer');
select t.as_(2); select public.share_progress(t.week('0000001'), '[]'); select t.as_(1); select t.fails('select public.cheer(''Bond_2'', 6)', 'check'), t.fails('select public.cheer(''Bond_2'', null)', 'null'); select public.cheer('bond_2', 3); select public.cheer('Bond_2', 1);
select t.is('once a day, the first one counts', public.bonds() -> 'cheered', '[{"kind": 3, "name": "Bond_2"}]'::jsonb); select t.is('none for oneself', public.bonds() -> 'cheers', '[]'::jsonb);
select t.as_(3); select public.cheer('Bond_1', 0) where false; select t.fails('select public.cheer(''Bond_2'', 2)', 'no_friend');
select t.as_(2); select t.is('it arrives', public.bonds() -> 'cheers', '[{"kind": 3, "name": "Bond_1"}]'::jsonb); select public.cheers_seen(); select t.is('and is seen once', public.bonds() -> 'cheers', '[]'::jsonb); select t.is('no user id leaves', public.bonds()::text ~ '00000000-', false);

-- An oath: both agree, and it counts from today on, whatever day a phone claims.
select t.as_(1); select t.fails('select public.ask_oath(''Bond_8'')', 'no_friend'); select t.is('asked', public.ask_oath('Bond_2'), 'asked'); select t.is('asked twice is once', public.ask_oath('Bond_2'), 'asked'); select t.is('waits', public.bonds() -> 'asked', '["Bond_2"]'::jsonb); select t.is('no oath yet', public.bonds() -> 'oaths', '[]'::jsonb);
select t.fails('select public.answer_oath(''Bond_2'', true)', 'no_oath'); select public.share_progress(t.week('rrrrrr1'), '[]');
select t.as_(2); select t.is('the friend is asked', public.bonds() -> 'asking', '["Bond_1"]'::jsonb); select public.answer_oath('Bond_1', true, '2020-01-01'); select t.is('both kept today', t.oath('links') || t.oath('cool'), '1false'); select t.is('asking a sworn one', public.ask_oath('Bond_1'), 'sworn');
reset role; select t.is('a day back at most', since >= (now() at time zone 'utc')::date - 1, true) from private.oaths; select t.is('the days before count for nothing, but are noted', count(*) > 1, true) from private.oath_days where user_id::text like '%b1';
-- Ten days ago, turned by hand. Rest counts as kept, one miss cools, a later tick mends it, two in a row end it.
create function t.turn(a text, b text) returns void language plpgsql as $$ begin
  update private.oaths set since = (now() at time zone 'utc')::date - 6 where asker::text like '%b1' and asked::text like '%b2'; delete from private.oath_days where right(user_id::text, 2) in ('b1', 'b2');
  insert into private.shared (user_id, week) select x.i, t.week(x.w) from (values ('00000000-0000-0000-0000-0000000000b1'::uuid, a), ('00000000-0000-0000-0000-0000000000b2', b)) x (i, w) on conflict (user_id) do update set week = excluded.week; end $$;
select t.turn('1111111', '1r211r1'); select t.is('rest days hold', t.oath('links') || t.oath('cool') || coalesce(t.oath('ended'), ''), '7false');
select t.turn('1111100', '1111110'); select t.is('today is not missed before it is over', t.oath('links') || t.oath('cool') || coalesce(t.oath('ended'), ''), '5true');
select t.turn('1101111', '1111111'); select t.is('a miss costs its link and no more', t.oath('links') || t.oath('cool'), '6false');
select t.turn('1101011', '1110111'); select t.is('two days in a row end it, whoever it was', t.oath('links') || coalesce(t.oath('ended'), ''), '2' || (now() at time zone 'utc')::date - 3);
select t.is('and nobody is named', (select string_agg(k, ',' order by k) from jsonb_object_keys(public.bonds() -> 'oaths' -> 0) k), 'cool,ended,last,links,name');
set role authenticated; select t.as_(1); select public.share_progress(t.week('1111111'), '[]'); select t.is('a late tick still counts', t.oath('links') || coalesce(t.oath('ended'), ''), '6'); select public.share_progress(t.week('0000000'), '[]'); select t.is('and nothing is taken back', t.oath('links'), '6');
select public.share_progress('{"day":"x","days":[1,2,3,4,5,6,7]}', '[]'), public.share_progress('{"day":"2027-01-01","days":[[1e99,1],{},null,"a",[],[],[]]}', '[]'), public.share_progress(null, '[]'); select t.is('rubbish and silence change nothing, and nothing is missed while it waits', t.oath('links') || coalesce(t.oath('ended'), ''), '6');
reset role; update private.oaths set since = since - 6; select t.is('silence for more than a week is an end', t.oath('ended') is not null, true); update private.oaths set since = since - 14; select t.is('told of for two weeks', jsonb_array_length(public.bonds() -> 'oaths'), 0);
set role authenticated; select t.is('an old one makes room', public.ask_oath('Bond_2'), 'asked'); select t.as_(2); select t.is('both asked', public.ask_oath('Bond_1'), 'sworn');
-- Five at most, for either of them.
select t.as_(1); select public.ask_oath('Bond_' || n) from generate_series(3, 6) n; select t.fails('select public.ask_oath(''Bond_7'')', 'too_many_oaths'); select t.as_(7); select t.is('being asked is no oath', public.ask_oath('Bond_1'), 'asked'); select t.as_(1); select t.fails('select public.answer_oath(''Bond_7'', true)', 'too_many_oaths'); select public.answer_oath('Bond_7', false); select t.is('no', public.bonds() -> 'asking', '[]'::jsonb);
select public.end_oath('Bond_6'); select t.is('taken back', jsonb_array_length(public.bonds() -> 'asked'), 3); select t.as_(3); select public.answer_oath('Bond_1', true); select public.end_oath('Bond_1'); reset role; select t.is('without an oath no days are kept', count(*), 0::bigint) from private.oath_days where user_id::text like '%b3';
-- Ending the friendship or a block takes both with it, and so does starting over.
set role authenticated; select t.as_(2); select public.share_progress(t.week('0000001'), '[]'); select t.as_(1); select public.cheer('Bond_2', 2); select public.block_player('Bond_2', true); reset role; select t.is('a block ends it', (select count(*) from private.oaths where asked::text like '%b2' or asker::text like '%b2') + (select count(*) from private.cheers where player::text like '%b2'), 0::bigint);
set role authenticated; select t.as_(4); select public.answer_oath('Bond_1', true); select public.push_records('[{"key":"reset","data":5,"edited_at":"2026-12-31T00:00:00Z"}]'); reset role; select t.is('starting over ends it', count(*), 0::bigint) from private.oaths where asked::text like '%b4';
-- Whoever leaves is gone everywhere, also from the copies of others.
set role authenticated; select t.as_(5); select public.share_progress(t.week('0000001'), '[]'); select public.answer_oath('Bond_1', true); select t.as_(1); select public.cheer('Bond_5', 4); reset role; select backup.take(); select t.is('copied', count(*), 2::bigint) from backup.copies where tab in ('private.oaths', 'private.cheers') and rows::text like '%b5%';
set role authenticated; select t.as_(5); select public.delete_account(); reset role; select t.is('gone', (select count(*) from private.oaths where asked::text like '%b5') + (select count(*) from private.cheers where player::text like '%b5') + (select count(*) from backup.copies where who::text like '%0000b5' or rows::text like '%0000000000b5%'), 0::bigint);

-- Who was away for a month is not on the board of everyone, apart from their own view of it.
update private.players set seen_at = now() - interval '31 days' where name = 'Bond_6'; set role authenticated; select t.as_(1); select t.is('not here', (select bool_or(x ->> 'name' = 'Bond_6') from jsonb_array_elements(public.leaderboard() -> 'rows') x), false); select t.is('but friends see them', (select bool_or(x ->> 'name' = 'Bond_6') from jsonb_array_elements(public.friends() -> 'friends') x), true);
select t.as_(6); select t.is('they find themselves', (select bool_or(x ->> 'name' = 'Bond_6') from jsonb_array_elements(public.leaderboard() -> 'rows') x), true);
-- The invited one hears how far they are, which the server decides.
reset role; insert into private.invited (user_id, by_user, at, days, last_day) values ('00000000-0000-0000-0000-0000000000b8', '00000000-0000-0000-0000-0000000000b1', now() - interval '3 days', 3, (now() at time zone 'utc')::date - 1); set role authenticated; select t.as_(8); select t.is('not by saying so', public.invite_news(1) -> 'by', '{"name": "Bond_1", "reached": 0}'::jsonb); select t.is('three days', public.invite_news(3) -> 'by' ->> 'reached', '3');
reset role; set request.uid = ''; delete from auth.users where id::text like '00000000-0000-0000-0000-0000000000b_';
\echo All good (bonds)
