-- Safety copies. Every night all that people have here is copied into a schema nobody can reach through the app, and kept for seven nights. That brings back what a bad
-- migration or a wrong delete took. It does not help when the whole project is lost. How to bring something back: RUNBOOK.md.
create schema backup;
revoke all on schema backup from public, anon, authenticated;
create table backup.nights (night date primary key, at timestamptz not null default now(), counts jsonb not null default '{}'); -- counts: how many rows of each table
-- All rows of one person in one table are one value, so they are compressed together and go together when the account is deleted. Tables without people use the zero id.
create table backup.copies (night date not null references backup.nights on delete cascade, tab text not null, who uuid not null, rows jsonb not null, primary key (night, tab, who));
create index copies_who on backup.copies (who);
alter table backup.nights enable row level security; alter table backup.copies enable row level security;

-- What is copied, in the order it has to come back, and the column that says whose it is. A new table has to be added here (npm run db checks).
create function backup.tables() returns table (n integer, tab text, owner text) language sql immutable set search_path = '' as $$
  values (1, 'auth.users', 'id'), (2, 'auth.identities', 'user_id'), (3, 'public.records', 'user_id'), (4, 'private.players', 'user_id'), (5, 'private.days', 'user_id'), (6, 'private.private_players', 'user_id'),
    (7, 'private.bots', 'user_id'), (8, 'private.strikes', 'user_id'), (9, 'private.reports', 'player'), (10, 'private.raids', null), (11, 'private.switches', null), (12, 'private.barred_names', null)
$$;

create function backup.take() returns jsonb language plpgsql set search_path = '' as $$
declare t record; tonight date := (now() at time zone 'utc')::date; sums jsonb;
begin
  delete from backup.nights where night = tonight or night < tonight - 6;
  insert into backup.nights (night) values (tonight);
  for t in select * from backup.tables() order by n loop
    execute format('insert into backup.copies (night, tab, who, rows) select $1, $2, %s, jsonb_agg(to_jsonb(r)) from %s r group by 3', coalesce('r.' || quote_ident(t.owner), quote_literal('00000000-0000-0000-0000-000000000000') || '::uuid'), t.tab) using tonight, t.tab;
  end loop;
  select jsonb_object_agg(x.tab, x.c) into sums from (select tab, sum(jsonb_array_length(rows)) as c from backup.copies where night = tonight group by tab) x;
  update backup.nights set counts = sums where night = tonight;
  return sums;
end $$;

-- Brings back what is missing from one table, for one person or for everybody. With overwrite, rows that are still there go back to how they were that night as well.
create function backup.restore(from_night date, which text, person uuid default null, overwrite boolean default false) returns bigint language plpgsql set search_path = '' as $$
declare cols text; vals text; keys text; sets text; done bigint;
begin
  if not exists (select 1 from backup.tables() where tab = which) then raise exception 'Not a table that is copied: %', which; end if;
  if not exists (select 1 from backup.nights where night = from_night) then raise exception 'Nothing was copied on %', from_night; end if;
  if not exists (select 1 from backup.copies where night = from_night and tab = which) then return 0; end if; -- it was empty
  -- Columns that are worked out cannot be written, and one that came later keeps its default. A new seq makes every device fetch the record again.
  select string_agg(quote_ident(a.attname), ', ' order by a.attnum), string_agg(case when which = 'public.records' and a.attname = 'seq' then 'nextval(''public.records_seq'')' else 'r.' || quote_ident(a.attname) end, ', ' order by a.attnum), string_agg(format('%1$I = excluded.%1$I', a.attname), ', ')
    into cols, vals, sets from pg_catalog.pg_attribute a where a.attrelid = which::regclass and a.attnum > 0 and not a.attisdropped and a.attgenerated = '' and a.attidentity <> 'a'
    and (select c.rows -> 0 from backup.copies c where c.night = from_night and c.tab = which limit 1) ? a.attname;
  select string_agg(quote_ident(a.attname), ', ') into keys from pg_catalog.pg_index i join pg_catalog.pg_attribute a on a.attrelid = i.indrelid and a.attnum = any (i.indkey) where i.indrelid = which::regclass and i.indisprimary;
  if overwrite and which = 'private.reports' then raise exception 'Reports can only be brought back, not overwritten'; end if; -- they get new numbers
  execute format('insert into %1$s (%2$s) select %3$s from backup.copies c, jsonb_populate_recordset(null::%1$s, c.rows) r where c.night = $1 and c.tab = $2 and ($3 is null or c.who = $3) on conflict %4$s', which, cols, vals,
    case when overwrite then format('(%s) do update set %s', keys, sets) else 'do nothing' end) using from_night, which, person;
  get diagnostics done = row_count; return done;
end $$;
revoke all on function backup.tables(), backup.take(), backup.restore(date, text, uuid, boolean) from public, anon, authenticated;

-- Whoever deletes their account is gone from the copies at once too. An account that is lost any other way can still be brought back.
create or replace function public.delete_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  delete from backup.copies where who = auth.uid();
  delete from auth.users where id = auth.uid();
end $$;

-- One account can fill 50 MB, about three years of food photos, so nobody can fill the database for everyone. pg_column_size counts what is stored, without unpacking it.
create function private.records_room() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and (select sum(100 + coalesce(pg_column_size(data), 0)) from public.records where user_id = auth.uid()) > 50000000 then raise exception 'account_full'; end if;
  return null;
end $$;
revoke all on function private.records_room() from public, anon, authenticated;
create trigger records_room after insert or update on public.records for each statement execute function private.records_room();

-- What the alerts in Grafana watch. One line of numbers, nothing about anybody.
create view private.health as select extract(epoch from now() - (select max(at) from backup.nights)) / 3600 as backup_hours, pg_database_size(current_database()) / 1e6 as megabytes, (select count(*) from private.reports where sent_at > now() - interval '1 day') as reports;
grant select on private.health to grafana_reader;

-- 17:40 UTC, in the middle of the night in Adelaide. The empty Postgres of npm run db has no clock.
do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron with schema pg_catalog;
    perform cron.schedule('backup', '40 17 * * *', 'select backup.take()');
  end if;
end $$;
