-- Which of our links bring players: streakbound.com/tiktok, /instagram and so on (.github/site/links.mjs). Only sums for each day: how often a link was opened, and how many of
-- those who came through it made a hero, made an account and came back on another day. Nothing here says who anybody is, so nothing has to go when an account is deleted.
create table private.visits (
  day     date     not null, -- in Adelaide, like the dashboards
  source  text     not null check (source in ('tiktok', 'instagram', 'youtube', 'x', 'facebook', 'threads', 'reddit', 'discord')),
  post    text     not null default '' check (post ~ '^[a-z0-9-]{0,40}$'), -- what follows the platform, such as one video: streakbound.com/youtube/day-one
  step    text     not null check (step in ('click', 'hero', 'account', 'back')),
  n       integer  not null default 1,
  primary key (day, source, post, step)
);
alter table private.visits enable row level security;
revoke all on private.visits from public, anon, authenticated;

-- Counts one step. Anybody can call it, as with any counter on a website, so it takes only known words, and fifty posts a day for each platform: more than that are counted without their name.
create function public.count_visit(source text, step text, post text default '') returns void language plpgsql security definer set search_path = '' as $$
declare today date := (now() at time zone 'Australia/Adelaide')::date; what text := lower(coalesce(count_visit.post, ''));
begin
  if what !~ '^[a-z0-9-]{0,40}$' then what := ''; end if;
  if what <> '' and not exists (select 1 from private.visits v where v.day = today and v.source = count_visit.source and v.post = what)
    and (select count(distinct v.post) from private.visits v where v.day = today and v.source = count_visit.source and v.post <> '') >= 50 then what := ''; end if;
  insert into private.visits as v (day, source, post, step) values (today, count_visit.source, what, count_visit.step)
  on conflict on constraint visits_pkey do update set n = v.n + 1 where v.n < 1000000;
end $$;
revoke all on function public.count_visit(text, text, text) from public;
grant execute on function public.count_visit(text, text, text) to anon, authenticated;

-- One line for each day, platform and post, for the dashboard "Streakbound links" (supabase/links.json) and the Hub.
create view private.links as select day, source, post, coalesce(sum(n) filter (where step = 'click'), 0)::integer as clicks, coalesce(sum(n) filter (where step = 'hero'), 0)::integer as heroes,
  coalesce(sum(n) filter (where step = 'account'), 0)::integer as accounts, coalesce(sum(n) filter (where step = 'back'), 0)::integer as back from private.visits group by day, source, post;
revoke all on private.links from public, anon, authenticated;
grant select on private.links to grafana_reader;

-- The nightly copy. What it holds is a list of its own from the migration "friends" on, and a function before that.
do $do$ begin
  if to_regclass('backup.what') is not null then insert into backup.what (n, tab, owner) values (50, 'private.visits', null);
  else
    create or replace function backup.tables() returns table (n integer, tab text, owner text) language sql immutable set search_path = '' as $$
      values (1, 'auth.users', 'id'), (2, 'auth.identities', 'user_id'), (3, 'public.records', 'user_id'), (4, 'private.players', 'user_id'), (5, 'private.days', 'user_id'), (6, 'private.private_players', 'user_id'),
        (7, 'private.bots', 'user_id'), (8, 'private.strikes', 'user_id'), (9, 'private.reports', 'player'), (10, 'private.raids', null), (11, 'private.switches', null), (12, 'private.barred_names', null), (50, 'private.visits', null)
    $$;
  end if;
end $do$;
