-- The six later peoples: each on its own side, and the side moves along when somebody changes. Rolled back, so that no other test counts them.
begin; reset role;
insert into auth.users (id) select ('00000000-0000-0000-0000-0000000005' || lpad(n::text, 2, '0'))::uuid from generate_series(1, 6) n;
insert into private.players (user_id, name, race) select ('00000000-0000-0000-0000-0000000005' || lpad(n::text, 2, '0'))::uuid, 'Folk_' || n, (array['stoneborn', 'whisker', 'thornwood', 'minotaur', 'troll', 'hollow'])[n] from generate_series(1, 6) n;
select t.is('each on its side', (select string_agg(side, ',' order by name) from private.players where name like 'Folk\_%'), 'dawn,dawn,dawn,maw,maw,maw');
update private.players set race = 'troll', side = 'dawn' where name = 'Folk_1'; select t.is('the side moves along', (select side from private.players where name = 'Folk_1'), 'maw');
select t.fails('update private.players set race = ''owl'' where name = ''Folk_2''', 'check');
rollback;
