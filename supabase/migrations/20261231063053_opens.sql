-- How many people play, with or without an account, and how many come back. Only sums again: each device adds one a day to two of them that nothing ties together,
-- how long ago it was opened before and how many days ago its hero was made. From the first follow the players of any 7 or 30 days without counting anybody twice, from the second who comes back.
create table private.opens (
  day       date      not null, -- the player's own date
  platform  text      not null check (platform in ('web', 'android', 'ios')),
  what      text      not null check (what in ('gap', 'age')),
  -- gap: days since it was last opened, 31 for longer, 0 for a new hero, 32 for a hero from before this was counted. age: days since the hero was made, 91 for longer.
  days      smallint  not null check (days between 0 and case what when 'gap' then 32 else 91 end),
  n         integer   not null default 1,
  primary key (day, platform, what, days)
);
alter table private.opens enable row level security;
revoke all on private.opens from public, anon, authenticated;
insert into backup.what (n, tab, owner) values (60, 'private.opens', null);

-- Called once a day by each device. Anybody can call it, as with any counter. Whoever switched off the numbers in Settings is left out here too.
create function public.count_open(platform text, day date, gap integer, age integer) returns void language plpgsql security definer set search_path = '' as $$
begin
  if count_open.day is null or abs(count_open.day - (now() at time zone 'utc')::date) > 1 or (gap = 0) is distinct from (age = 0) and gap <> 32 then return; end if;
  if exists (select 1 from private.private_players p where p.user_id = auth.uid()) then return; end if;
  insert into private.opens as o (day, platform, what, days) values (count_open.day, count_open.platform, 'gap', least(gap, 32)), (count_open.day, count_open.platform, 'age', least(age, 91))
  on conflict on constraint opens_pkey do update set n = o.n + 1 where o.n < 10000000;
end $$;
revoke all on function public.count_open(text, date, integer, integer) from public;
grant execute on function public.count_open(text, date, integer, integer) to anon, authenticated;

-- An iPhone's daily line was refused until now, because the list of platforms was older than the iPhone app.
alter table private.days drop constraint days_platform_check, add constraint days_platform_check check (platform in ('', 'web', 'android', 'ios', 'bot'));

-- Everything the page Players of the Hub shows, for real players only. Sums, never who.
-- 'everyone' counts devices from private.opens, 'accounts' counts people who are signed in, from private.days. Both have the same shape, for each platform and for all of them.
create function private.player_monitor() returns jsonb language sql stable security definer set search_path = '' as $$
  with t as (select (now() at time zone 'Australia/Adelaide')::date as today),
  sides (p) as (values ('all'), ('web'), ('android'), ('ios')),
  real as (select u.id, (u.created_at at time zone 'Australia/Adelaide')::date as made from auth.users u where not exists (select 1 from private.bots b where b.user_id = u.id)),
  acts as (select d.user_id, least(d.day, t.today) as day, d.platform, d.due, d.done, d.streak, d.app, d.seen_at from private.days d join real r on r.id = d.user_id, t),
  -- People with an account
  a_from as (select min(day) as day from acts),
  a_days as (
    select s.p, g.d::date as d, count(distinct a.user_id) filter (where a.day = g.d) as active, count(distinct a.user_id) filter (where a.day > g.d::date - 7) as week, count(distinct a.user_id) as month
    from t, a_from f, sides s cross join lateral generate_series(greatest(f.day, t.today - 119), t.today, interval '1 day') g(d)
    left join acts a on a.day between g.d::date - 29 and g.d::date and (s.p = 'all' or a.platform = s.p) group by s.p, g.d
  ),
  a_first as (
    select r.id, least(r.made, min(a.day)) as first, (array_agg(a.platform order by a.day))[1] as platform from a_from f, real r left join acts a on a.user_id = r.id group by r.id, r.made, f.day having least(r.made, min(a.day)) >= f.day
  ),
  a_back as (select s.p, x.first, a.day - x.first as age, count(distinct x.id) as n from sides s join a_first x on s.p = 'all' or x.platform = s.p join acts a on a.user_id = x.id where a.day - x.first between 1 and 30 group by 1, 2, 3),
  a_cohorts as (select s.p, x.first, count(*) as size from sides s join a_first x on s.p = 'all' or x.platform = s.p group by 1, 2),
  -- Every device
  opens as (select least(o.day, t.today) as day, o.platform, o.what, o.days, o.n from private.opens o, t),
  o_from as (select platform, min(day) as day from opens group by platform),
  o_days as (
    select s.p, g.d::date as d, coalesce(sum(o.n) filter (where o.day = g.d), 0) as active,
      -- Each device counts at its first opening inside the window: the one before that lies outside, or there was none.
      coalesce(sum(o.n) filter (where o.day > g.d::date - 7 and (o.days = 0 or o.days > o.day - (g.d::date - 6))), 0) as week, coalesce(sum(o.n) filter (where o.days = 0 or o.days > o.day - (g.d::date - 29)), 0) as month
    from t, (select min(day) as day from o_from) f, sides s cross join lateral generate_series(greatest(f.day, t.today - 119), t.today, interval '1 day') g(d)
    left join opens o on o.what = 'gap' and o.day between g.d::date - 29 and g.d::date and (s.p = 'all' or o.platform = s.p) group by s.p, g.d
  ),
  o_ages as (select s.p, o.day - o.days as first, o.days as age, sum(o.n) as n from sides s join opens o on s.p = 'all' or o.platform = s.p join o_from f on f.platform = o.platform where o.what = 'age' and o.days <= 30 and o.day - o.days >= f.day group by 1, 2, 3),
  o_cohorts as (select p, first, n as size from o_ages where age = 0),
  -- What only accounts tell
  last as (select distinct on (user_id) * from acts order by user_id, day desc)
  select jsonb_build_object(
    'at', now(), 'today', t.today,
    'accounts', jsonb_build_object(
      'from', (select day from a_from), 'total', (select count(*) from real), 'with_hero', (select count(distinct user_id) from acts), 'left_out', (select count(*) from private.private_players join real on id = user_id),
      'here', (select count(distinct user_id) from acts where seen_at > now() - interval '30 minutes'),
      'days', (select jsonb_agg(jsonb_build_array(d.p, d.d, d.active, coalesce(c.size, 0), d.week, d.month) order by d.d) from a_days d left join a_cohorts c on c.p = d.p and c.first = d.d),
      'cohorts', (select jsonb_agg(jsonb_build_object('p', c.p, 'first', c.first, 'size', c.size, 'back', coalesce((select jsonb_object_agg(b.age, b.n) from a_back b where b.p = c.p and b.first = c.first), '{}')) order by c.first) from a_cohorts c where c.first > t.today - 180)),
    'everyone', jsonb_build_object(
      'from', (select min(day) from o_from), 'since', (select jsonb_object_agg(platform, day) from o_from), 'total', (select coalesce(sum(n), 0) from opens where what = 'gap' and days in (0, 32)),
      'totals', (select jsonb_object_agg(platform, n) from (select platform, sum(n) as n from opens where what = 'gap' and days in (0, 32) group by platform) x),
      'days', (select jsonb_agg(jsonb_build_array(d.p, d.d, d.active, coalesce(c.size, 0), d.week, d.month) order by d.d) from o_days d left join o_cohorts c on c.p = d.p and c.first = d.d),
      'cohorts', (select jsonb_agg(jsonb_build_object('p', c.p, 'first', c.first, 'size', c.size, 'back', coalesce((select jsonb_object_agg(b.age, b.n) from o_ages b where b.p = c.p and b.first = c.first and b.age > 0), '{}')) order by c.first) from o_cohorts c where c.first > t.today - 180)),
    'platforms', (select jsonb_object_agg(platform, n) from (select platform, count(distinct user_id) as n from acts group by platform) x),
    'kept', (select jsonb_object_agg(s.p, (select jsonb_build_object('due', coalesce(sum(due) filter (where day >= t.today - 7), 0), 'done', coalesce(sum(done) filter (where day >= t.today - 7), 0), 'due_before', coalesce(sum(due) filter (where day < t.today - 7), 0), 'done_before', coalesce(sum(done) filter (where day < t.today - 7), 0)) from acts where day between t.today - 14 and t.today - 1 and (s.p = 'all' or platform = s.p))) from sides s),
    'versions', (select jsonb_agg(jsonb_build_object('app', app, 'platform', platform, 'n', n) order by n desc) from (select app, platform, count(*) as n from last where day > t.today - 30 group by app, platform) x),
    'streaks', (select jsonb_build_object('none', count(*) filter (where s = 0), 'days', count(*) filter (where s between 1 and 6), 'weeks', count(*) filter (where s between 7 and 29), 'months', count(*) filter (where s >= 30)) from (select case when day >= t.today - 1 then streak else 0 end as s from last where day > t.today - 30) x),
    -- Here the week before and not since, and the other way round: back after a week or more away.
    'quiet', (select count(*) from last where day between t.today - 13 and t.today - 7),
    'returned', (select count(*) from (select user_id, day - lag(day) over (partition by user_id order by day) as gap, day from acts) x where x.gap > 7 and x.day > t.today - 7),
    'links', (select jsonb_build_object('clicks', coalesce(sum(clicks), 0), 'heroes', coalesce(sum(heroes), 0), 'accounts', coalesce(sum(accounts), 0), 'back', coalesce(sum(back), 0), 'from', min(day)) from private.links)
  ) from t
$$;
revoke all on function private.player_monitor() from public, anon, authenticated;
grant execute on function private.player_monitor() to grafana_reader;

-- The Hub on the owner's PC asks with a key. Only its SHA-256 is kept, and it is put in by hand: insert into private.monitor_keys values ('<sha256 in hex>', 'PC'). Without a right key there is no answer.
create table private.monitor_keys (hash text primary key check (hash ~ '^[0-9a-f]{64}$'), name text not null, made_at timestamptz not null default now());
alter table private.monitor_keys enable row level security;
revoke all on private.monitor_keys from public, anon, authenticated;
insert into backup.what (n, tab, owner) values (61, 'private.monitor_keys', null);
create function public.player_monitor(key text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from private.monitor_keys k where k.hash = encode(sha256(convert_to(player_monitor.key, 'UTF8')), 'hex')) then return null; end if;
  return private.player_monitor();
end $$;
revoke all on function public.player_monitor(text) from public;
grant execute on function public.player_monitor(text) to anon, authenticated;
