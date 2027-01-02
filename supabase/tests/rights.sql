-- Who may do what. A new function or table that strangers can use has to be added here on purpose.
reset role;
select t.is('what somebody without an account can call', (select string_agg(p.proname, ', ' order by p.proname) from pg_proc p where p.pronamespace = 'public'::regnamespace and has_function_privilege('anon', p.oid, 'execute')), 'count_open, count_steps, count_visit, invite_from, player_monitor');
select t.is('every table has row-level security', (select string_agg(c.oid::regclass::text, ', ') from pg_class c where c.relkind in ('r', 'p') and c.relnamespace in ('public'::regnamespace, 'private'::regnamespace) and not c.relrowsecurity), null::text);
select t.is('nobody reaches the private schemas', (select string_agg(r || ' ' || n, ', ') from unnest(array['anon', 'authenticated']) r, unnest(array['private', 'backup']) n where has_schema_privilege(r, n, 'usage')), null::text);
select t.is('what runs with the rights of its owner says where it looks', (select string_agg(p.oid::regprocedure::text, ', ') from pg_proc p where p.prosecdef and p.pronamespace in ('public'::regnamespace, 'private'::regnamespace) and not coalesce(p.proconfig::text ~ 'search_path', false)), null::text);
begin; create table public.fresh (n int); create function public.fresh_call() returns int language sql as 'select 1'; select t.is('what is new belongs to nobody', has_table_privilege('anon', 'public.fresh', 'select') or has_table_privilege('authenticated', 'public.fresh', 'insert'), false); rollback;
-- The statistics: only recent days, and nothing but a version where the version goes.
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000f1'); set role authenticated; set request.uid = '00000000-0000-0000-0000-0000000000f1';
select public.log_days(jsonb_build_array(t.day(current_date - 399, 1, 1), t.day(current_date - 401, 1, 1), t.day('-infinity', 1, 1), t.day(current_date, 2, 1) || '{"app": "<b>hello</b>"}', t.day(current_date - 1, 2, 1) || '{"app": "1.55.702"}'));
reset role; select t.is('only recent days are kept', (select string_agg((current_date - day) || ' ' || app, ', ' order by day) from private.days where user_id = '00000000-0000-0000-0000-0000000000f1'), '399 1.0.0, 1 1.55.702, 0 '); delete from auth.users where id = '00000000-0000-0000-0000-0000000000f1';
\echo All good (rights)
