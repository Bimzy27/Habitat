-- Power past a million billion keeps its order, and a streak is never longer than there were days for it.
insert into auth.users (id) select ('00000000-0000-0000-0000-0000000000f' || n)::uuid from generate_series(1, 3) n;
set role authenticated;
set request.uid = '00000000-0000-0000-0000-0000000000f1'; select public.claim_name('Faraway', t.hero('elf', 1, 1) || '{"power": 2.5e+21}');
set request.uid = '00000000-0000-0000-0000-0000000000f2'; select public.claim_name('Further', t.hero('elf', 1, 1) || '{"power": 2.6e+21}');
select t.is('the order stays far up', (select jsonb_agg(x -> 'name' order by (x ->> 'place')::int) from jsonb_array_elements(public.leaderboard('power') -> 'rows') x where x ->> 'name' like 'F%r%' and x ->> 'name' in ('Faraway', 'Further')), '["Further", "Faraway"]'::jsonb);
select t.is('and comes back whole', (select (x ->> 'power')::numeric from (select public.leaderboard() -> 'me' as x) q), 2.6e21);
select t.is('Renown as in the app', (select (x ->> 'renown')::bigint from (select public.leaderboard() -> 'me' as x) q), round(100 * cbrt(2.6e19) * 1.01)::bigint);
select t.fails('select public.save_player(''{"power": 1e37}'')', 'check'), t.fails('select public.save_player(''{"power": -1}'')', 'check');
set request.uid = '00000000-0000-0000-0000-0000000000f3'; select public.claim_name('Skipper', t.hero('elf', 1, 900) || jsonb_build_object('since', current_date - 10));
select t.is('a clock that was moved on', (select (x ->> 'streak') || '/' || (x ->> 'best') from (select public.leaderboard() -> 'me' as x) q), '25/25');
select public.save_player(t.hero('elf', 1, 12) || '{"since": "nonsense"}'); select t.is('an honest one is left alone', public.leaderboard() -> 'me' ->> 'streak', '12');
reset role; delete from auth.users where id::text like '00000000-0000-0000-0000-0000000000f_';
\echo All good (far heroes)
