-- Someone who starts over (a new value in their 'reset' record) also starts over on the leaderboard. Their name and their place in the list of players stay.
create function private.reset_player() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and old.data is not distinct from new.data then return null; end if;
  update private.players set level = 1, power = 0, wave = 1, streak = 0, best = 0, streak_ends = now(), worn = '{}' where user_id = new.user_id;
  return null;
end $$;
revoke all on function private.reset_player() from public, anon, authenticated;
create trigger records_reset after insert or update on public.records for each row when (new.key = 'reset' and new.data is not null) execute function private.reset_player();
