-- Inviting friends. Every player has one code for their link. Who is new and came through it counts for the one who shared it, and each time that friend's streak
-- passes a mark the inviter gets a pack of gems (rules/invite.ts in the app says how many). The gems themselves live in the player's own save, like all gems.
-- Gems are worth faking accounts for, so what counts is decided here: one inviter for each account, new accounts only, and a mark needs days that really went by.
create table private.invites (
  user_id uuid        primary key references auth.users (id) on delete cascade,
  code    text        not null unique check (code ~ '^[a-z2-9]{8}$'),
  made_at timestamptz not null default now()
);
create table private.invited (
  user_id  uuid        primary key references auth.users (id) on delete cascade, -- the friend. One inviter each, for good
  by_user  uuid        not null references auth.users (id) on delete cascade,
  id       uuid        not null default gen_random_uuid() unique, -- what the inviter's app calls this friend, so no user id ever leaves
  at       timestamptz not null default now(),
  days     integer     not null default 0, -- on how many days their app was here, counted by this server's clock
  last_day date,
  reached  smallint    not null default 0 check (reached in (0, 3, 7, 30)) -- the highest mark. It never goes down
);
create index invited_by on private.invited (by_user, at);
alter table private.invites enable row level security; alter table private.invited enable row level security;
insert into backup.what (n, tab, owner) values (40, 'private.invites', 'user_id'), (41, 'private.invited', 'user_id');

-- Letters and digits nobody mixes up when reading them out: no 0, 1, l or o.
create function private.new_code() returns text language sql volatile set search_path = '' as $$
  select string_agg(substr('abcdefghijkmnpqrstuvwxyz23456789', 1 + get_byte(b, i) % 32, 1), '') from (select uuid_send(gen_random_uuid()) as b) x, unnest(array[0, 1, 2, 3, 4, 5, 10, 11]) i
$$;
-- The player's name, as long as they show themselves on the leaderboard.
create function private.shown_name(who uuid) returns text language sql stable set search_path = '' as $$ select name from private.players where user_id = who and listed $$;
-- The highest mark a streak has reached. The app says how long the streak is and is not believed alone: almost as many days have to have passed here, with the app open on most of them.
create function private.mark_of(streak integer, days integer, since interval) returns smallint language sql immutable set search_path = '' as $$
  select case when streak >= 30 and days >= 24 and since >= interval '28 days' then 30 when streak >= 7 and days >= 6 and since >= interval '5 days' then 7 when streak >= 3 and days >= 2 and since >= interval '1 day' then 3 else 0 end::smallint
$$;

-- Who sent this link, for the first page a friend sees. The only one that works without an account.
create function public.invite_from(invite text) returns text language sql stable security definer set search_path = '' as $$ select private.shown_name(i.user_id) from private.invites i where i.code = lower(invite) $$;

-- Takes the invite somebody arrived with, once. An account is new for a week, and nobody can be invited by an account younger than their own, so two players cannot invite each other.
create function public.take_invite(invite text) returns text language plpgsql security definer set search_path = '' as $$
declare who uuid := auth.uid(); host uuid; born timestamptz;
begin
  if who is null then raise exception 'sign_in'; end if;
  select i.user_id into host from private.invites i where i.code = lower(invite);
  if host is null or exists (select 1 from private.bots where user_id in (host, who)) then raise exception 'invite_unknown'; end if;
  if host = who then raise exception 'invite_self'; end if;
  if exists (select 1 from private.invited where user_id = who) then raise exception 'invite_taken'; end if;
  select created_at into born from auth.users where id = who;
  if born is null or born < now() - interval '7 days' or born <= (select created_at from auth.users where id = host) then raise exception 'invite_old'; end if;
  insert into private.invited (user_id, by_user, days, last_day) values (who, host, 1, (now() at time zone 'utc')::date) on conflict (user_id) do nothing;
  return private.shown_name(host);
end $$;

-- Asked each time the app opens. Notes that a friend was here today and how far their streak is, and answers with the player's own code and the friends that count: the first ten.
-- The inviter sees a name only if it is on the leaderboard anyway, and the marks, never the streak itself or anything about habits.
create function public.invite_news(streak integer default 0) returns jsonb language plpgsql security definer set search_path = '' as $$
declare who uuid := auth.uid(); today date := (now() at time zone 'utc')::date;
begin
  if who is null then raise exception 'sign_in'; end if;
  while not exists (select 1 from private.invites where user_id = who) loop insert into private.invites (user_id, code) values (who, private.new_code()) on conflict do nothing; end loop;
  update private.invited set days = days + (last_day is distinct from today)::integer, last_day = today where user_id = who and last_day is distinct from today;
  update private.invited set reached = greatest(reached, private.mark_of(streak, days, now() - at)) where user_id = who and reached < private.mark_of(streak, days, now() - at);
  return jsonb_build_object('code', (select code from private.invites where user_id = who),
    -- Whether a code can still be typed in: the account is new and nobody has invited it yet.
    'open', not exists (select 1 from private.invited where user_id = who) and exists (select 1 from auth.users where id = who and created_at > now() - interval '7 days'),
    'by', (select jsonb_build_object('name', private.shown_name(by_user)) from private.invited where user_id = who),
    -- Those with a streak first, so nobody's gems wait behind friends who never came back. How many of them bring gems is decided by the app (TUNING.invite.friends).
    'friends', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'reached', f.reached, 'name', p.name, 'race', p.race) order by f.reached = 0, f.at)
      from (select * from private.invited where by_user = who order by reached = 0, at limit 50) f left join private.players p on p.user_id = f.user_id and p.listed), '[]'::jsonb));
end $$;

-- Whoever deletes their own account also leaves the nightly copies of the friends they invited. An account that is lost any other way can still be brought back.
create function private.forget_inviter() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is distinct from old.user_id then return null; end if;
  delete from backup.copies c where c.tab = 'private.invited' and c.rows -> 0 ->> 'by_user' = old.user_id::text;
  return null;
end $$;
create trigger invites_forget after delete on private.invites for each row execute function private.forget_inviter();

revoke all on all functions in schema private from public, anon, authenticated;
revoke all on private.invites, private.invited from public, anon, authenticated;
revoke all on function public.invite_from(text), public.take_invite(text), public.invite_news(integer) from public, anon;
grant execute on function public.take_invite(text), public.invite_news(integer) to authenticated;
grant execute on function public.invite_from(text) to anon, authenticated;
