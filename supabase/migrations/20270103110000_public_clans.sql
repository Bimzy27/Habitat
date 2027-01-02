-- Public clans, and a goal everybody in a clan reaches together. A clan is private unless its leader lists it, so nothing changes for those there are. Whoever finds a listed one asks to be let in,
-- and its leader decides. Nothing here is a text somebody writes: what strangers see of a clan is its name (checked against the barred words), banner, size and how it stands in battle.
alter table private.clans add column listed boolean not null default false;
-- Who asks to be let in. Somebody who was turned down is not told: for them it goes on waiting until it runs out after 30 days. gone: they took it back themselves.
create table private.clan_asks (
  clan uuid not null references private.clans (id) on delete cascade, user_id uuid not null references private.players (user_id) on delete cascade,
  state text not null default 'waiting' check (state in ('waiting', 'declined')), gone boolean not null default false, at timestamptz not null default now(), primary key (clan, user_id)
);
create index clan_asks_user on private.clan_asks (user_id, at);
-- How many full days somebody in a clan had in a week (from Monday), taken from the week they share with their clans anyway. Kept for about six weeks.
create table private.clan_days (user_id uuid not null references private.players (user_id) on delete cascade, week date not null, days smallint not null check (days between 0 and 7), primary key (user_id, week));
create table private.clan_goals (clan uuid not null references private.clans (id) on delete cascade, week date not null, reached_at timestamptz not null default now(), primary key (clan, week));
alter table private.clan_asks enable row level security; alter table private.clan_days enable row level security; alter table private.clan_goals enable row level security;
insert into backup.what (n, tab, owner) values (37, 'private.clan_asks', 'user_id'), (38, 'private.clan_days', 'user_id'), (39, 'private.clan_goals', null);

-- The goal: three full days for each member who was there before the week began and had a full day in the week before, and never less than for two. So whoever is away costs the others nothing, and
-- whoever is new only helps. Five days of one person count at most, so nobody can carry a clan alone and nobody has to have a perfect week. The same numbers as CLAN.goal in src/game/rules/clan.ts (tested).
create function private.clan_goal(which uuid, w date) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('week', w,
    'need', 3 * greatest(2, (select count(*) from private.clan_members m join private.clan_days d on d.user_id = m.user_id and d.week = w - 7 and d.days > 0 where m.clan = which and (m.joined_at at time zone 'utc')::date < w)),
    'done', coalesce((select sum(least(5, d.days)) from private.clan_members m join private.clan_days d on d.user_id = m.user_id and d.week = w where m.clan = which), 0),
    'got', exists (select 1 from private.clan_goals g where g.clan = which and g.week = w))
$$;
create function private.note_clan_days(who uuid, shared jsonb) returns void language plpgsql set search_path = '' as $$
declare latest date := private.last_day();
begin
  insert into private.clan_days (user_id, week, days) select who, date_trunc('week', d.day)::date, count(*) from private.week_days(shared) d where d.kept >= 1 and d.kept >= d.planned and d.day between latest - 9 and latest group by 2
    on conflict (user_id, week) do update set days = greatest(private.clan_days.days, excluded.days);
  delete from private.clan_days where user_id = who and week < latest - 42;
  insert into private.clan_goals (clan, week) select m.clan, d.week from private.clan_members m join private.clan_days d on d.user_id = m.user_id, private.clan_goal(m.clan, d.week) g
    where m.user_id = who and d.week >= latest - 16 and (g ->> 'done')::integer >= (g ->> 'need')::integer on conflict do nothing;
end $$;
-- Beside share_progress, like shared_days for the oaths. A fault in here must never keep somebody's week from being saved.
create function private.shared_clans() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from private.clan_members where user_id = new.user_id) then perform private.note_clan_days(new.user_id, new.week); end if; return null;
exception when others then raise warning 'clan days: %', sqlerrm; return null;
end $$;
create trigger shared_clans after insert or update on private.shared for each row execute function private.shared_clans();

-- Open to everybody, or only with an invitation. Who asked before it was closed is still waiting for an answer.
create function public.clan_list(which uuid, listed boolean) returns void language plpgsql security definer set search_path = '' as $$
begin perform private.clan_led(which); update private.clans c set listed = coalesce(clan_list.listed, false) where c.id = which; end $$;

-- Whether somebody may see a clan on the list: not when they or its leader blocked the other, not after they were removed from it or reported it, and not while three people have reported its name.
create function private.clan_shown(which uuid, who uuid) returns boolean language sql stable set search_path = '' as $$
  select exists (select 1 from private.clans c join private.clan_members l on l.clan = c.id and l.leads where c.id = which and c.listed and not c.bot and not private.blocked(who, l.user_id)
    and not exists (select 1 from private.clan_calls k where k.clan = c.id and k.user_id = who and k.state = 'removed')
    and not exists (select 1 from private.reports r where r.by_user = who and r.player = l.user_id and r.name = 'Clan: ' || c.name)
    and (select count(distinct r.by_user) from private.reports r where r.player = l.user_id and r.name = 'Clan: ' || c.name) < 3)
$$;
-- The public clans with these words in their name. Without words those worth joining: with room, and a leader who was here in the last two weeks to answer. The liveliest come first.
create function public.clan_find(words text default '') returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare who uuid := private.clan_me(); w text := lower(btrim(left(coalesce(words, ''), 24)));
begin
  return (select coalesce(jsonb_agg(x.row order by x.o), '[]'::jsonb) from (
    select row_number() over (order by lower(c.name) = w desc, starts_with(lower(c.name), w) desc, private.clan_size(c.id) < 50 desc, a.lively desc, c.made_at desc, c.id) as o,
      jsonb_build_object('id', c.id, 'name', c.name, 'members', private.clan_size(c.id), 'side', c.side, 'banner', c.banner, 'rating', c.rating, 'battles', c.battles, 'lively', a.lively,
        'in', exists (select 1 from private.clan_members m where m.clan = c.id and m.user_id = who), 'asked', exists (select 1 from private.clan_asks k where k.clan = c.id and k.user_id = who and not k.gone and k.at > now() - interval '30 days')) as row
    from private.clans c, lateral (select count(*) filter (where p.seen_at > now() - interval '7 days') as lively, bool_or(m.leads and p.seen_at > now() - interval '14 days') as led from private.clan_members m join private.players p using (user_id) where m.clan = c.id) a
    where c.listed and private.clan_shown(c.id, who) and case when w = '' then a.led and private.clan_size(c.id) < 50 and not exists (select 1 from private.clan_members m where m.clan = c.id and m.user_id = who) else position(w in lower(c.name)) > 0 end
    order by 1 limit 40) x);
end $$;
-- Asking to be let in. Whoever was invited by a member is in at once. Five can wait at a time, ten go out a day.
create function public.clan_apply(which uuid) returns text language plpgsql security definer set search_path = '' as $$
declare who uuid := private.clan_me(); had private.clan_asks;
begin
  perform private.clan_room(who);
  if exists (select 1 from private.clan_members where clan = which and user_id = who) then return 'in'; end if;
  if not private.clan_shown(which, who) then raise exception 'clan_closed'; end if;
  if private.clan_size(which) >= 50 then raise exception 'clan_full'; end if;
  if exists (select 1 from private.clan_calls where clan = which and user_id = who and state = 'asked') then perform private.clan_enter(which, who); return 'in'; end if;
  select * into had from private.clan_asks where clan = which and user_id = who;
  if had.state = 'declined' and had.at > now() - interval '30 days' then update private.clan_asks set gone = false where clan = which and user_id = who; return 'asked'; end if;
  if (select count(*) from private.clan_asks where user_id = who and not gone and state = 'waiting' and at > now() - interval '30 days' and clan <> which) >= 5 or (select count(*) from private.clan_asks where user_id = who and at > now() - interval '1 day') >= 10 then raise exception 'too_many_asks'; end if;
  insert into private.clan_asks (clan, user_id) values (which, who) on conflict (clan, user_id) do update set state = 'waiting', gone = false, at = now();
  return 'asked';
end $$;
create function public.clan_unapply(which uuid) returns void language plpgsql security definer set search_path = '' as $$
begin if auth.uid() is null then raise exception 'sign_in'; end if; update private.clan_asks set gone = true where clan = which and user_id = auth.uid(); end $$;
create function private.asking_for(which uuid, leader uuid) returns setof uuid language sql stable set search_path = '' as $$
  select k.user_id from private.clan_asks k where k.clan = which and k.state = 'waiting' and not k.gone and k.at > now() - interval '30 days' and not private.blocked(leader, k.user_id)
$$;
-- Who asks, for the leader only: the cards of the leaderboard, because the sheet before asking says so. Not their week, that is for members.
create function public.clan_asking(which uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare who uuid := private.clan_led(which);
begin return (select coalesce(jsonb_agg(e - 'week' order by n), '[]'::jsonb) from jsonb_array_elements(private.board(array(select private.asking_for(which, who)))) with ordinality x (e, n)); end $$;
create function public.clan_decide(which uuid, player_name text, yes boolean) returns void language plpgsql security definer set search_path = '' as $$
declare who uuid := private.clan_led(which); whom uuid;
begin
  select p.user_id into whom from private.players p where lower(p.name) = lower(player_name) and p.user_id in (select private.asking_for(which, who));
  if whom is null then raise exception 'not_asking'; end if;
  if not yes then update private.clan_asks set state = 'declined', at = now() where clan = which and user_id = whom; return; end if;
  if (select count(*) from private.clan_members where user_id = whom) >= 5 then raise exception 'they_full'; end if;
  perform private.clan_enter(which, whom);
end $$;
-- However somebody gets in, by link, by name or by the leader's yes: then they no longer ask.
create function private.clan_entered() returns trigger language plpgsql security definer set search_path = '' as $$
begin delete from private.clan_asks where clan = new.clan and user_id = new.user_id; return null; end $$;
create trigger clan_entered after insert on private.clan_members for each row execute function private.clan_entered();
-- The weeks (this one and the last) in which a clan of theirs reached its goal with their help. One chest a week, however many clans, and joining afterwards brings none.
create function private.clan_won(who uuid) returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(distinct g.week), '[]'::jsonb) from private.clan_goals g join private.clan_members m on m.clan = g.clan and m.user_id = who and m.joined_at <= g.reached_at join private.clan_days d on d.user_id = who and d.week = g.week and d.days > 0 where g.week >= private.last_day() - 16
$$;

-- One line each in functions that stay as they are otherwise. It stops when a line is not there. Five clans for one person: whoever is in more stays in them.
do $$ declare x text[]; was text; now_ text; begin
  foreach x slice 1 in array array[
    ['private.clan_room(uuid)', '>= 10 then', '>= 5 then'],
    ['public.clans()', '''code'', c.code,', '''code'', c.code, ''listed'', c.listed, ''asks'', case when m.leads then (select count(*) from private.asking_for(c.id, who)) else 0 end, ''goals'', (select jsonb_agg(private.clan_goal(c.id, w.d) order by w.d desc) from (values (date_trunc(''week'', private.last_day())::date), (date_trunc(''week'', private.last_day())::date - 7)) w (d)),'],
    ['public.clans()', '''calls'', coalesce(', '''won'', private.clan_won(who), ''asked'', coalesce((select jsonb_agg(jsonb_build_object(''id'', c.id, ''name'', c.name, ''members'', private.clan_size(c.id), ''side'', c.side, ''banner'', c.banner, ''rating'', c.rating, ''battles'', c.battles) order by k.at desc) from private.clan_asks k join private.clans c on c.id = k.clan where k.user_id = who and not k.gone and k.at > now() - interval ''30 days''), ''[]''::jsonb), ''calls'', coalesce('],
    ['public.clan_report(uuid)', '(c.battles > 0 or', '(c.listed or c.battles > 0 or']
  ] loop
    was := pg_get_functiondef(x[1]::regprocedure); now_ := replace(was, x[2], x[3]); if now_ = was then raise exception 'not found in %', x[1]; end if; execute now_;
  end loop;
end $$;
-- What those in a clan have shared so far counts from the start.
do $$ declare s record; begin for s in select user_id, week from private.shared where week is not null and user_id in (select user_id from private.clan_members) loop perform private.note_clan_days(s.user_id, s.week); end loop; end $$;

revoke all on all functions in schema private from public, anon, authenticated;
revoke all on private.clan_asks, private.clan_days, private.clan_goals from public, anon, authenticated;
do $$ declare f text; begin
  foreach f in array array['clan_list(uuid, boolean)', 'clan_find(text)', 'clan_apply(uuid)', 'clan_unapply(uuid)', 'clan_asking(uuid)', 'clan_decide(uuid, text, boolean)'] loop
    execute format('revoke all on function public.%s from public, anon', f); execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
