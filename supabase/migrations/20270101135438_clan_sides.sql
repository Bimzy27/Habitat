-- Heroes of both sides can lead a clan and march with it. The clan keeps a side of its own, which decides its banner and whom it meets, and its leader can change it.
-- Nothing changes for apps that do not know this: they only go on telling somebody of the other side that they cannot march.
alter table private.clans add column turn text check (turn in ('dawn', 'maw')); -- the side it goes to once the battle of this week is fought
create or replace function private.marching(which uuid, w date) returns setof uuid language sql stable set search_path = '' as $$
  select m.user_id from private.clan_marches m join private.players p on p.user_id = m.user_id where m.clan = which and m.since <= w
$$;
-- While a battle waits the side stays as it was drawn, and changes right after. The lock is the one of war_pair, so nobody is matched in between.
create function public.clan_side(which uuid, wanted text) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.clan_led(which); if wanted is null or wanted not in ('dawn', 'maw') then raise exception 'bad_side'; end if;
  perform pg_advisory_xact_lock(827364);
  if exists (select 1 from private.battles b where b.fought_at is null and which in (b.dawn, b.maw)) then update private.clans c set turn = nullif(wanted, c.side) where c.id = which;
  else update private.clans c set side = wanted, turn = null where c.id = which; end if;
end $$;
revoke all on function public.clan_side(uuid, text) from public, anon; grant execute on function public.clan_side(uuid, text) to authenticated;
-- One line each in functions that stay as they are otherwise. It stops when a line is not there.
do $$ declare x text[]; was text; now_ text; begin
  foreach x slice 1 in array array[
    ['public.clan_march(uuid, boolean, text)', E'  if (select side from private.players where user_id = who) <> (select side from private.clans where id = which) then raise exception ''other_side''; end if;\n', ''],
    ['private.war_army(uuid, integer)', 'h.since <= b.week and p.side = c.side and d.done >= 1', 'h.since <= b.week and d.done >= 1'],
    ['private.war_settle(uuid, integer, jsonb, integer, jsonb)', 'return true;', 'update private.clans x set side = x.turn, turn = null where x.id in (b.dawn, b.maw) and x.turn is not null; return true;'],
    ['public.clans()', '''side'', c.side, ''banner'', c.banner, ''rating'', c.rating, ''battles'', c.battles, ''wins''', '''side'', c.side, ''turn'', c.turn, ''banner'', c.banner, ''rating'', c.rating, ''battles'', c.battles, ''wins'''],
    -- How a season ended is asked of the clan, whichever side it was on by then.
    ['public.clan_war(jsonb)', '(select private.clan_rank((z.after ->> f.side)::integer) from private.battles z where z.fought_at is not null and private.season_of(z.week) = private.season_of(b.week) and case f.side when 0 then z.dawn = b.dawn else z.maw = b.maw end order by z.week desc limit 1)',
      '(select private.clan_rank((z.after ->> (z.maw = o.id)::integer)::integer) from private.battles z, (select case f.side when 0 then b.dawn else b.maw end as id) o where z.fought_at is not null and private.season_of(z.week) = private.season_of(b.week) and o.id in (z.dawn, z.maw) order by z.week desc limit 1)']
  ] loop
    was := pg_get_functiondef(x[1]::regprocedure); now_ := replace(was, x[2], x[3]); if now_ = was then raise exception 'not found in %', x[1]; end if; execute now_;
  end loop;
end $$;
