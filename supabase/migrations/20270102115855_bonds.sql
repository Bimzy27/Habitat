-- What friends can do for each other: cheer, and keep a shared oath. As with friends, the app reaches none of these tables and no function hands out a user id.
-- A cheer is one of six pictures, never words, so there is nothing to moderate. One for each day somebody kept a habit, and the day is theirs: what they said last about their week.
create table private.cheers (
  by_user uuid        not null references private.players (user_id) on delete cascade,
  player  uuid        not null references private.players (user_id) on delete cascade, -- who is cheered
  day     date        not null,
  kind    smallint    not null check (kind between 0 and 5),
  at      timestamptz not null default now(),
  seen    boolean     not null default false,
  primary key (by_user, player, day), check (by_user <> player)
);
create index cheers_player on private.cheers (player, seen);

-- A shared oath: two friends, and a link for each day both kept something. Saved is only who and since when. How many links there are is worked out from the days below.
create table private.oaths (
  asker    uuid        not null references private.players (user_id) on delete cascade,
  asked    uuid        not null references private.players (user_id) on delete cascade,
  asked_at timestamptz not null default now(),
  since    date, -- the first day that counts. Until the other one said yes it is only a question
  primary key (asker, asked), check (asker <> asked)
);
create unique index oaths_pair on private.oaths (least(asker, asked), greatest(asker, asked));
create index oaths_asked on private.oaths (asked);
-- The days somebody with an oath kept: at least one habit, or nothing was planned. Only whether, never how many or which. A day is never taken back, so a late tick can only help.
create table private.oath_days (user_id uuid not null references private.players (user_id) on delete cascade, day date not null, primary key (user_id, day));
alter table private.cheers enable row level security; alter table private.oaths enable row level security; alter table private.oath_days enable row level security;
insert into backup.what (n, tab, owner) values (23, 'private.cheers', 'by_user'), (24, 'private.oaths', 'asker'), (25, 'private.oath_days', 'user_id');

-- The latest date there is anywhere on earth right now. What a phone says about a later day is not believed.
create function private.last_day() returns date language sql stable set search_path = '' as $$ select ((now() at time zone 'utc') + interval '14 hours')::date $$;
-- The seven days somebody sent (private.shared.week), one row each. Whatever is not in the shape of a week gives none, because it comes from a phone.
create function private.week_days(week jsonb) returns table (day date, kept integer, planned integer) language plpgsql stable set search_path = '' as $$
begin
  if jsonb_typeof(week -> 'days') is distinct from 'array' or jsonb_array_length(week -> 'days') <> 7 then return; end if;
  return query select (week ->> 'day')::date - (7 - x.i)::integer, coalesce((x.d ->> 0)::numeric, 0)::integer, coalesce((x.d ->> 1)::numeric, 0)::integer from jsonb_array_elements(week -> 'days') with ordinality as x (d, i);
exception when others then return;
end $$;
create function private.note_days(who uuid) returns void language sql set search_path = '' as $$
  insert into private.oath_days (user_id, day) select who, w.day from private.shared s, private.week_days(s.week) w
  where s.user_id = who and (w.kept >= 1 or w.planned = 0) and w.day between private.last_day() - 9 and private.last_day() on conflict do nothing
$$;
-- Written down as the week comes in, beside share_progress, so that neither has to be written again for the other.
create function private.shared_days() returns trigger language plpgsql security definer set search_path = '' as $$
begin if exists (select 1 from private.oaths where new.user_id in (asker, asked)) then perform private.note_days(new.user_id); end if; return null; end $$;
create trigger shared_days after insert or update on private.shared for each row execute function private.shared_days();

-- How an oath stands. A day both kept is a link. A day one of them missed cools the chain, and two in a row end it. A day is missed once that person has told of a later one, or when nothing
-- was heard of it for a week: until then it waits, because a phone that stayed shut may still bring a day of rest. Nobody learns from this who it was.
create function private.oath_state(a uuid, b uuid, since date) returns jsonb language plpgsql stable set search_path = '' as $$
declare d record; links integer := 0; missed date; last date; ended date; told_a date; told_b date;
begin
  select least(max(w.day), private.last_day()) into told_a from private.shared s, private.week_days(s.week) w where s.user_id = a;
  select least(max(w.day), private.last_day()) into told_b from private.shared s, private.week_days(s.week) w where s.user_id = b;
  for d in select g::date as day, x.day is not null as a_kept, y.day is not null as b_kept from generate_series(since::timestamp, private.last_day()::timestamp, '1 day') g
    left join private.oath_days x on x.user_id = a and x.day = g::date left join private.oath_days y on y.user_id = b and y.day = g::date order by 1 loop
    if d.a_kept and d.b_kept then links := links + 1; missed := null; last := d.day;
    elsif (not d.a_kept and (d.day < told_a or d.day < private.last_day() - 8)) or (not d.b_kept and (d.day < told_b or d.day < private.last_day() - 8)) then
      if missed = d.day - 1 then ended := d.day; exit; end if; missed := d.day;
    end if;
  end loop;
  return jsonb_build_object('links', links, 'last', last, 'cool', missed is not null, 'ended', ended);
end $$;
create function private.oath_runs(o private.oaths) returns boolean language sql stable set search_path = '' as $$ select o.since is not null and private.oath_state(o.asker, o.asked, o.since) ->> 'ended' is null $$;
-- Five are enough, so that each means something. Questions somebody asked count for them, those they were asked do not.
create function private.oaths_of(who uuid) returns integer language sql stable set search_path = '' as $$
  select count(*)::integer from private.oaths o where (o.asker = who and o.since is null) or (who in (o.asker, o.asked) and private.oath_runs(o))
$$;
create function private.are_friends(a uuid, b uuid) returns boolean language sql stable set search_path = '' as $$
  select exists (select 1 from private.friends where since is not null and least(asker, asked) = least(a, b) and greatest(asker, asked) = greatest(a, b))
$$;

-- Everything the app shows of it. 'cheers': what came in and was not looked at yet. 'cheered': friends whose last day the caller cheered already. An oath that ended is told of for two weeks.
create function public.bonds() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare who uuid := auth.uid();
begin
  if who is null then raise exception 'sign_in'; end if;
  return jsonb_build_object(
    'cheers', (select coalesce(jsonb_agg(jsonb_build_object('name', p.name, 'kind', c.kind) order by c.at desc), '[]'::jsonb) from (select * from private.cheers where player = who and not seen and at > now() - interval '7 days' order by at desc limit 50) c join private.players p on p.user_id = c.by_user),
    'cheered', (select coalesce(jsonb_agg(jsonb_build_object('name', p.name, 'kind', c.kind)), '[]'::jsonb) from private.cheers c join private.players p on p.user_id = c.player join private.shared s on s.user_id = c.player where c.by_user = who and c.day = private.cheer_day(s.week)),
    'oaths', (select coalesce(jsonb_agg(jsonb_build_object('name', x.name) || x.state order by (x.state ->> 'links')::integer desc, x.name), '[]'::jsonb) from (
      select p.name, private.oath_state(o.asker, o.asked, o.since) as state from private.oaths o join private.players p on p.user_id = case when o.asker = who then o.asked else o.asker end where who in (o.asker, o.asked) and o.since is not null) x
      where coalesce((x.state ->> 'ended')::date > private.last_day() - 14, true)),
    'asking', (select coalesce(jsonb_agg(p.name order by o.asked_at desc), '[]'::jsonb) from private.oaths o join private.players p on p.user_id = o.asker where o.asked = who and o.since is null),
    'asked', (select coalesce(jsonb_agg(p.name order by o.asked_at desc), '[]'::jsonb) from private.oaths o join private.players p on p.user_id = o.asked where o.asker = who and o.since is null));
end $$;

-- The day a cheer is for: the last one they told of, if a habit was kept on it and it is not long ago. The day before while nothing is done yet on the new one.
create function private.cheer_day(week jsonb) returns date language sql stable set search_path = '' as $$
  select max(w.day) from private.week_days(week) w where w.kept >= 1 and w.day between private.last_day() - 2 and private.last_day() and w.day >= (week ->> 'day')::date - 1
$$;
create function public.cheer(player_name text, kind integer) returns void language plpgsql security definer set search_path = '' as $$
declare who uuid := auth.uid(); other uuid := private.player_named(player_name); d date;
begin
  if who is null then raise exception 'sign_in'; end if;
  if other is null or not private.are_friends(who, other) then raise exception 'no_friend'; end if;
  select private.cheer_day(s.week) into d from private.shared s where s.user_id = other; if d is null then raise exception 'no_cheer'; end if;
  delete from private.cheers c where c.at < now() - interval '14 days';
  insert into private.cheers (by_user, player, day, kind) values (who, other, d, kind) on conflict do nothing;
end $$;
create function public.cheers_seen() returns void language plpgsql security definer set search_path = '' as $$
begin if auth.uid() is null then raise exception 'sign_in'; end if; update private.cheers set seen = true where player = auth.uid() and not seen; end $$;

-- Asks a friend for a shared oath, or says yes when they asked already. Answers 'asked' or 'sworn'. One that ended makes room for a new one.
create function private.swear(who uuid, other uuid, day text) returns text language plpgsql set search_path = '' as $$
declare o private.oaths; first date := (now() at time zone 'utc')::date;
begin
  perform 1 from private.players where user_id in (who, other) order by user_id for update; -- two at once cannot both take the last place
  select * into o from private.oaths where asker in (who, other) and asked in (who, other);
  if o.asker is not null and o.since is not null then
    if private.oath_runs(o) then return 'sworn'; end if;
    delete from private.oaths where asker = o.asker and asked = o.asked; o := null;
  end if;
  if o.asker = who then return 'asked'; end if;
  if private.oaths_of(who) >= 5 then raise exception 'too_many_oaths'; end if;
  if o.asker is null then insert into private.oaths (asker, asked) values (who, other); return 'asked'; end if;
  if private.oaths_of(other) > 5 then raise exception 'oaths_full'; end if; -- their question to this one is in the count
  -- It begins today, where the one who says yes lives. A phone with another date moves it by a day at most.
  begin first := greatest(first - 1, least(first + 1, day::date)); exception when others then null; end;
  update private.oaths set since = coalesce(first, (now() at time zone 'utc')::date) where asker = other and asked = who;
  perform private.note_days(who), private.note_days(other); return 'sworn';
end $$;
create function public.ask_oath(player_name text, day text default null) returns text language plpgsql security definer set search_path = '' as $$
declare who uuid := auth.uid(); other uuid := private.player_named(player_name);
begin
  if who is null then raise exception 'sign_in'; end if;
  if other is null or not private.are_friends(who, other) then raise exception 'no_friend'; end if;
  return private.swear(who, other, day);
end $$;
-- Yes or no to somebody who asked. A no deletes the question and is not told.
create function public.answer_oath(player_name text, yes boolean, day text default null) returns void language plpgsql security definer set search_path = '' as $$
declare who uuid := auth.uid(); other uuid := private.player_named(player_name);
begin
  if who is null then raise exception 'sign_in'; end if;
  if not exists (select 1 from private.oaths where asker = other and asked = who and since is null) then raise exception 'no_oath'; end if;
  if yes then perform private.swear(who, other, day); else delete from private.oaths where asker = other and asked = who and since is null; end if;
end $$;
-- Ends an oath for both, or takes a question back.
create function public.end_oath(player_name text) returns void language plpgsql security definer set search_path = '' as $$
declare who uuid := auth.uid(); other uuid := private.player_named(player_name);
begin
  if who is null then raise exception 'sign_in'; end if;
  delete from private.oaths where (asker = who and asked = other) or (asker = other and asked = who and since is not null);
end $$;

-- A friendship that ends, also by a block, takes the oath and the cheers with it.
create function private.part_friends() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from private.oaths where asker in (old.asker, old.asked) and asked in (old.asker, old.asked);
  delete from private.cheers where by_user in (old.asker, old.asked) and player in (old.asker, old.asked); return null;
end $$;
create trigger friends_part after delete on private.friends for each row execute function private.part_friends();
-- Without an oath nobody's days are kept.
create function private.forget_days() returns trigger language plpgsql security definer set search_path = '' as $$
begin delete from private.oath_days d where d.user_id in (old.asker, old.asked) and not exists (select 1 from private.oaths o where d.user_id in (o.asker, o.asked)); return null; end $$;
create trigger oaths_forget after delete on private.oaths for each row execute function private.forget_days();
-- Starting over takes away what was shown, so the oaths end as well.
create function private.reset_bonds() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and old.data is not distinct from new.data then return null; end if;
  delete from private.oaths where new.user_id in (asker, asked); delete from private.cheers where new.user_id in (by_user, player); return null;
end $$;
create trigger records_reset_bonds after insert or update on public.records for each row when (new.key = 'reset' and new.data is not null) execute function private.reset_bonds();
-- Whoever deletes their own account also leaves the nightly copies of the others. Beside delete_account, which goes on as it is. An account that is lost any other way can still be brought back.
create function private.forget_bonds() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is distinct from old.user_id then return null; end if;
  update backup.copies c set rows = coalesce((select jsonb_agg(r) from jsonb_array_elements(c.rows) r where old.user_id::text is distinct from coalesce(r ->> 'asked', r ->> 'player')), '[]'::jsonb)
    where c.tab in ('private.oaths', 'private.cheers') and c.rows::text like '%' || old.user_id || '%';
  delete from backup.copies where tab in ('private.oaths', 'private.cheers') and rows = '[]'::jsonb; return null;
end $$;
create trigger players_forget_bonds after delete on private.players for each row execute function private.forget_bonds();

-- As before, and whoever was invited hears how far they are themselves: the same first mark brings gems to both.
create or replace function public.invite_news(streak integer default 0) returns jsonb language plpgsql security definer set search_path = '' as $$
declare who uuid := auth.uid(); today date := (now() at time zone 'utc')::date;
begin
  if who is null then raise exception 'sign_in'; end if;
  while not exists (select 1 from private.invites where user_id = who) loop insert into private.invites (user_id, code) values (who, private.new_code()) on conflict do nothing; end loop;
  update private.invited set days = days + (last_day is distinct from today)::integer, last_day = today where user_id = who and last_day is distinct from today;
  update private.invited set reached = greatest(reached, private.mark_of(streak, days, now() - at)) where user_id = who and reached < private.mark_of(streak, days, now() - at);
  return jsonb_build_object('code', (select code from private.invites where user_id = who),
    -- Whether a code can still be typed in: the account is new and nobody has invited it yet.
    'open', not exists (select 1 from private.invited where user_id = who) and exists (select 1 from auth.users where id = who and created_at > now() - interval '7 days'),
    'by', (select jsonb_build_object('name', private.shown_name(by_user), 'reached', reached) from private.invited where user_id = who),
    -- Those with a streak first, so nobody's gems wait behind friends who never came back. How many of them bring gems is decided by the app (TUNING.invite.friends).
    'friends', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'reached', f.reached, 'name', p.name, 'race', p.race) order by f.reached = 0, f.at)
      from (select * from private.invited where by_user = who order by reached = 0, at limit 50) f left join private.players p on p.user_id = f.user_id and p.listed), '[]'::jsonb));
end $$;

-- As before, and the board of everyone shows who was here in the last thirty days. Whoever comes back is on it again at once, and always finds themselves.
create or replace function public.leaderboard(sort text default 'renown', only_side text default null) returns jsonb language sql stable security definer set search_path = '' as $$
  with live as (
    select p.*, b.user_id is not null as bot, case when p.streak_ends > now() then p.streak else 0 end as days,
      p.seen_at > now() - interval '30 days' or p.user_id = auth.uid() as here from private.players p left join private.bots b using (user_id)
    where b.user_id is null or (select w.on_now from private.switches w where w.name = 'show_bots')
  ), scored as (
    select l.*, private.renown(l.power, l.days) as renown from live l
  ), ranked as (
    select s.*, rank() over (order by case sort when 'power' then s.power when 'streak' then s.days::bigint else s.renown end desc, s.renown desc) as place
    from scored s where s.listed and s.here and (only_side is null or s.side = only_side)
  ), cards as (
    select r.place, r.joined_at, r.user_id = auth.uid() as me, jsonb_build_object('place', r.place, 'name', r.name, 'side', r.side, 'race', r.race, 'style', r.style, 'level', r.level, 'power', r.power, 'wave', r.wave,
      'streak', r.days, 'best', r.best, 'renown', r.renown, 'worn', r.worn, 'book', r.book, 'joined', r.joined_at, 'me', r.user_id = auth.uid(), 'bot', r.bot) as card
    from ranked r
  )
  select case when auth.uid() is null then null else jsonb_build_object(
    'rows', coalesce((select jsonb_agg(c.card order by c.place, c.joined_at) from (select * from cards order by place, joined_at limit 100) c), '[]'::jsonb),
    'me', (select jsonb_build_object('name', s.name, 'listed', s.listed, 'side', s.side, 'race', s.race, 'style', s.style, 'level', s.level, 'power', s.power, 'wave', s.wave, 'streak', s.days, 'best', s.best, 'renown', s.renown, 'worn', s.worn, 'book', s.book, 'joined', s.joined_at, 'me', true,
      'place', (select c.place from cards c where c.me)) from scored s where s.user_id = auth.uid()),
    'sides', (select jsonb_object_agg(x.side, jsonb_build_object('players', x.n, 'renown', x.total)) from (select side, count(*) as n, sum(renown) as total from scored where listed and here group by side) x)
  ) end
$$;

revoke all on all functions in schema private from public, anon, authenticated;
revoke all on private.cheers, private.oaths, private.oath_days from public, anon, authenticated;
do $$ declare f text; begin
  foreach f in array array['bonds()', 'cheer(text, integer)', 'cheers_seen()', 'ask_oath(text, text)', 'answer_oath(text, boolean, text)', 'end_oath(text)'] loop
    execute format('revoke all on function public.%s from public, anon', f); execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
