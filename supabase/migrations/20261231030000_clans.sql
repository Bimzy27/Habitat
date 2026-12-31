-- Clans: groups of players with a leaderboard of their own. Everyone may start one clan and be in several. What a member sees of another is what the leaderboard shows
-- (private.board), never a habit. Like the players, the tables sit where the app cannot reach them, and no function hands out a user id.
create table private.clans (
  id        uuid        primary key default gen_random_uuid(),
  name      text        not null check (length(name) between 3 and 24 and name ~ '^[A-Za-z0-9]+([ ''-][A-Za-z0-9]+)*$'),
  code      text        not null unique default substr(replace(gen_random_uuid()::text, '-', ''), 1, 10) check (code ~ '^[0-9a-f]{10}$'), -- whoever has it may join
  named_at  timestamptz not null default now(),
  made_at   timestamptz not null default now()
);
create table private.clan_members (
  clan      uuid        not null references private.clans (id) on delete cascade,
  user_id   uuid        not null references private.players (user_id) on delete cascade,
  leads     boolean     not null default false,
  joined_at timestamptz not null default now(),
  primary key (clan, user_id)
);
create index clan_members_user on private.clan_members (user_id);
create unique index clan_members_one_leader on private.clan_members (clan) where leads;
create unique index clan_members_one_clan on private.clan_members (user_id) where leads; -- one clan of one's own
-- Who was asked by name, and who may not come back by the link. A 'no' stays for a while, so that nobody is asked over and over.
create table private.clan_calls (
  clan      uuid        not null references private.clans (id) on delete cascade,
  user_id   uuid        not null references private.players (user_id) on delete cascade,
  state     text        not null check (state in ('asked', 'declined', 'removed')),
  by_user   uuid        references private.players (user_id) on delete set null,
  at        timestamptz not null default now(),
  primary key (clan, user_id)
);
create index clan_calls_user on private.clan_calls (user_id); create index clan_calls_by on private.clan_calls (by_user, at);
alter table private.clans enable row level security; alter table private.clan_members enable row level security; alter table private.clan_calls enable row level security;
insert into backup.what (n, tab, owner) values (30, 'private.clans', null), (31, 'private.clan_members', 'user_id'), (32, 'private.clan_calls', 'user_id');

-- A clan is never without a leader. When the leader goes, also by deleting the account, it passes to whoever has been there longest and leads none yet. Without such a member it ends.
create function private.clan_heir() returns trigger language plpgsql security definer set search_path = '' as $$
declare next_one uuid;
begin
  if not old.leads or not exists (select 1 from private.clans where id = old.clan) then return null; end if;
  select m.user_id into next_one from private.clan_members m where m.clan = old.clan and not exists (select 1 from private.clan_members x where x.user_id = m.user_id and x.leads) order by m.joined_at, m.user_id limit 1;
  if next_one is null then delete from private.clans where id = old.clan; else update private.clan_members set leads = true where clan = old.clan and user_id = next_one; end if;
  return null;
end $$;
create trigger clan_heir after delete on private.clan_members for each row execute function private.clan_heir();

-- The same barred words as for players. Words are looked at one by one, and joined when somebody spaces out the letters.
create function private.clan_name_problem(wanted text) returns text language plpgsql stable set search_path = '' as $$
declare plain text := translate(lower(wanted), '0134578''', 'oieastb'); joined text := regexp_replace(plain, '[ -]', '', 'g');
begin
  if wanted is null or length(wanted) not between 3 and 24 or wanted !~ '^[A-Za-z0-9]+([ ''-][A-Za-z0-9]+)*$' or wanted !~ '[A-Za-z]' then return 'clan_shape'; end if;
  if exists (select 1 from private.barred_names b where case when b.whole then joined = b.word else position(b.word in plain) > 0 or (plain ~ '(^|[ -])[a-z0-9]{1,2}([ -]|$)' and position(b.word in joined) > 0) end) then return 'name_barred'; end if;
  return null;
end $$;

-- The caller, who has to be signed in and have a player name: the others see it.
create function private.clan_me() returns uuid language plpgsql stable set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'sign_in'; end if;
  if not exists (select 1 from private.players where user_id = auth.uid()) then raise exception 'no_name'; end if;
  return auth.uid();
end $$;
create function private.clan_led(which uuid) returns uuid language plpgsql stable set search_path = '' as $$
begin
  if not exists (select 1 from private.clan_members where clan = which and user_id = private.clan_me() and leads) then raise exception 'not_leader'; end if;
  return auth.uid();
end $$;
create function private.clan_size(which uuid) returns integer language sql stable set search_path = '' as $$ select count(*)::integer from private.clan_members where clan = which $$;

-- All the caller's clans, the own one first, and the clans that ask for them.
create function public.clans() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare who uuid := auth.uid();
begin
  if who is null then raise exception 'sign_in'; end if;
  return jsonb_build_object(
    'mine', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'code', c.code, 'leads', m.leads, 'members', private.clan_size(c.id),
      'leader', (select p.name from private.clan_members l join private.players p using (user_id) where l.clan = c.id and l.leads)) order by m.leads desc, m.joined_at)
      from private.clan_members m join private.clans c on c.id = m.clan where m.user_id = who), '[]'::jsonb),
    'calls', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'members', private.clan_size(c.id), 'by', p.name) order by k.at desc)
      from private.clan_calls k join private.clans c on c.id = k.clan join private.players p on p.user_id = k.by_user where k.user_id = who and k.state = 'asked' and not private.blocked(who, k.by_user)), '[]'::jsonb));
end $$;

-- One clan's leaderboard, for its members only. The rows are those of the big one.
create function public.clan_board(which uuid, sort text default 'renown') returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'sign_in'; end if;
  if not exists (select 1 from private.clan_members where clan = which and user_id = auth.uid()) then raise exception 'not_member'; end if;
  return private.board(array(select user_id from private.clan_members where clan = which), sort);
end $$;

create function public.clan_make(wanted text) returns uuid language plpgsql security definer set search_path = '' as $$
declare who uuid := private.clan_me(); problem text := private.clan_name_problem(wanted); made uuid;
begin
  if problem is not null then raise exception '%', problem; end if;
  if exists (select 1 from private.clan_members where user_id = who and leads) then raise exception 'one_clan'; end if;
  perform private.clan_room(who);
  insert into private.clans (name) values (wanted) returning id into made;
  insert into private.clan_members (clan, user_id, leads) values (made, who, true);
  return made;
exception when unique_violation then raise exception 'one_clan';
end $$;

create function public.clan_rename(which uuid, wanted text) returns void language plpgsql security definer set search_path = '' as $$
declare problem text := private.clan_name_problem(wanted);
begin
  perform private.clan_led(which); if problem is not null then raise exception '%', problem; end if;
  if exists (select 1 from private.clans where id = which and lower(name) <> lower(wanted) and named_at > now() - interval '1 day' and named_at > made_at) then raise exception 'name_wait'; end if;
  update private.clans set name = wanted, named_at = case when lower(name) = lower(wanted) then named_at else now() end where id = which;
end $$;

-- Ten clans are enough for one person, and fifty people for one clan. The rows are locked first, so two at once cannot both take the last place.
create function private.clan_room(who uuid) returns void language plpgsql set search_path = '' as $$
begin
  perform 1 from private.players where user_id = who for update;
  if (select count(*) from private.clan_members where user_id = who) >= 10 then raise exception 'clans_full'; end if;
end $$;
create function private.clan_enter(which uuid, who uuid) returns void language plpgsql set search_path = '' as $$
begin
  if exists (select 1 from private.clan_members where clan = which and user_id = who) then return; end if;
  perform private.clan_room(who); perform 1 from private.clans where id = which for update; if not found then raise exception 'no_clan'; end if;
  if private.clan_size(which) >= 50 then raise exception 'clan_full'; end if;
  insert into private.clan_members (clan, user_id) values (which, who) on conflict do nothing;
  delete from private.clan_calls where clan = which and user_id = who;
end $$;

-- What a link leads to, before joining. Null when it leads nowhere, which is also what somebody hears who was removed.
create function public.clan_look(invite text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'sign_in'; end if;
  return (select jsonb_build_object('id', c.id, 'name', c.name, 'members', private.clan_size(c.id), 'in', exists (select 1 from private.clan_members where clan = c.id and user_id = auth.uid()),
    'leader', (select p.name from private.clan_members l join private.players p using (user_id) where l.clan = c.id and l.leads))
    from private.clans c where c.code = lower(invite) and not exists (select 1 from private.clan_calls k where k.clan = c.id and k.user_id = auth.uid() and k.state = 'removed'));
end $$;
create function public.clan_join(invite text) returns uuid language plpgsql security definer set search_path = '' as $$
declare who uuid := private.clan_me(); found_one uuid;
begin
  select c.id into found_one from private.clans c where c.code = lower(invite) and not exists (select 1 from private.clan_calls k where k.clan = c.id and k.user_id = who and k.state = 'removed');
  if found_one is null then raise exception 'no_clan'; end if;
  perform private.clan_enter(found_one, who); return found_one;
end $$;

-- Asking somebody by name, open to every member. Whoever was removed can only be asked back by the leader. Somebody who blocked the one who asks is not bothered, and the one who asks is not told.
create function public.clan_invite(which uuid, player_name text) returns void language plpgsql security definer set search_path = '' as $$
declare who uuid := private.clan_me(); whom uuid; had private.clan_calls; is_leader boolean;
begin
  select leads into is_leader from private.clan_members where clan = which and user_id = who; if is_leader is null then raise exception 'not_member'; end if;
  if (select count(*) from private.clan_calls where by_user = who and at > now() - interval '1 day') >= 30 then raise exception 'too_many_calls'; end if;
  select p.user_id into whom from private.players p where lower(p.name) = lower(player_name) and not exists (select 1 from private.bots b where b.user_id = p.user_id);
  if whom is null then raise exception 'no_player'; end if;
  if exists (select 1 from private.clan_members where clan = which and user_id = whom) then raise exception 'already_in'; end if;
  select * into had from private.clan_calls where clan = which and user_id = whom;
  if (had.state = 'asked' and had.by_user is not null) or (had.state = 'declined' and had.at > now() - interval '30 days') then raise exception 'already_asked'; end if;
  if had.state = 'removed' and not is_leader then raise exception 'was_removed'; end if;
  insert into private.clan_calls (clan, user_id, state, by_user) values (which, whom, 'asked', who) on conflict (clan, user_id) do update set state = 'asked', by_user = who, at = now();
end $$;
create function public.clan_answer(which uuid, yes boolean) returns void language plpgsql security definer set search_path = '' as $$
declare who uuid := private.clan_me();
begin
  if not exists (select 1 from private.clan_calls where clan = which and user_id = who and state = 'asked') then raise exception 'no_clan'; end if;
  if yes then perform private.clan_enter(which, who); else update private.clan_calls set state = 'declined', at = now() where clan = which and user_id = who; end if;
end $$;

create function public.clan_leave(which uuid) returns void language plpgsql security definer set search_path = '' as $$
begin if auth.uid() is null then raise exception 'sign_in'; end if; delete from private.clan_members where clan = which and user_id = auth.uid(); end $$;
create function public.clan_remove(which uuid, player_name text) returns void language plpgsql security definer set search_path = '' as $$
declare who uuid := private.clan_led(which); whom uuid;
begin
  select m.user_id into whom from private.clan_members m join private.players p using (user_id) where m.clan = which and lower(p.name) = lower(player_name) and m.user_id <> who;
  if whom is null then raise exception 'no_player'; end if;
  delete from private.clan_members where clan = which and user_id = whom;
  insert into private.clan_calls (clan, user_id, state, by_user) values (which, whom, 'removed', who) on conflict (clan, user_id) do update set state = 'removed', by_user = who, at = now();
end $$;
-- Hands the clan to another member, who may not lead one already.
create function public.clan_hand(which uuid, player_name text) returns void language plpgsql security definer set search_path = '' as $$
declare who uuid := private.clan_led(which); whom uuid;
begin
  select m.user_id into whom from private.clan_members m join private.players p using (user_id) where m.clan = which and lower(p.name) = lower(player_name) and m.user_id <> who;
  if whom is null then raise exception 'no_player'; end if;
  if exists (select 1 from private.clan_members where user_id = whom and leads) then raise exception 'leads_already'; end if;
  update private.clan_members set leads = false where clan = which and user_id = who; update private.clan_members set leads = true where clan = which and user_id = whom;
exception when unique_violation then raise exception 'leads_already';
end $$;
create function public.clan_end(which uuid) returns void language plpgsql security definer set search_path = '' as $$
begin perform private.clan_led(which); delete from private.clans where id = which; end $$;
-- A new link. The old one leads nowhere from then on.
create function public.clan_relink(which uuid) returns void language plpgsql security definer set search_path = '' as $$
begin perform private.clan_led(which); update private.clans set code = default where id = which; end $$;
-- A clan's name is reported as its leader's, so it lands where the reports of names are looked at. For members and for whoever was asked.
create function public.clan_report(which uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'sign_in'; end if;
  if (select count(*) from private.reports where by_user = auth.uid() and sent_at > now() - interval '1 day') >= 20 then raise exception 'too_many'; end if;
  insert into private.reports (by_user, player, name) select auth.uid(), m.user_id, 'Clan: ' || c.name from private.clans c join private.clan_members m on m.clan = c.id and m.leads
  where c.id = which and m.user_id <> auth.uid() and (exists (select 1 from private.clan_members x where x.clan = which and x.user_id = auth.uid()) or exists (select 1 from private.clan_calls k where k.clan = which and k.user_id = auth.uid())) on conflict do nothing;
end $$;

-- As before, and whoever leaves is also taken out of the copies of those they asked into a clan.
create or replace function public.delete_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  delete from backup.copies where who = auth.uid();
  update backup.copies c set rows = coalesce((select jsonb_agg(r) from jsonb_array_elements(c.rows) r where auth.uid()::text is distinct from coalesce(r ->> 'asked', r ->> 'player')), '[]'::jsonb)
    where c.tab in ('private.friends', 'private.blocks') and c.rows::text like '%' || auth.uid() || '%';
  update backup.copies c set rows = (select jsonb_agg(case when r ->> 'by_user' = auth.uid()::text then r || '{"by_user": null}' else r end) from jsonb_array_elements(c.rows) r) where c.tab = 'private.clan_calls' and c.rows::text like '%' || auth.uid() || '%';
  delete from backup.copies where rows = '[]'::jsonb;
  delete from auth.users where id = auth.uid();
end $$;

revoke all on all functions in schema private from public, anon, authenticated;
revoke all on private.clans, private.clan_members, private.clan_calls from public, anon, authenticated;
do $$ declare f text; begin
  foreach f in array array['clans()', 'clan_board(uuid, text)', 'clan_make(text)', 'clan_rename(uuid, text)', 'clan_look(text)', 'clan_join(text)', 'clan_invite(uuid, text)', 'clan_answer(uuid, boolean)', 'clan_leave(uuid)', 'clan_remove(uuid, text)', 'clan_hand(uuid, text)', 'clan_end(uuid)', 'clan_relink(uuid)', 'clan_report(uuid)'] loop
    execute format('revoke all on function public.%s from public, anon', f); execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
