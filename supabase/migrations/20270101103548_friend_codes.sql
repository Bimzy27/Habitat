-- A player can also be found by the code of their link (private.invites), which they read out or send to a friend. Like the whole name it finds somebody who is hidden from the leaderboard too,
-- because only those have it whom they gave it to. Whoever is found still has to say yes. Older versions of the app get this as well: they send whatever was typed.
create or replace function public.find_players(wanted text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'sign_in'; end if;
  if length(coalesce(wanted, '')) < 3 then return '[]'::jsonb; end if;
  return (select coalesce(jsonb_agg(c - 'week' - 'place'), '[]'::jsonb) from jsonb_array_elements(private.board((select array_agg(x.user_id) from (
    select p.user_id from private.players p left join private.invites i on i.user_id = p.user_id and i.code = lower(wanted) where p.user_id <> auth.uid() and not exists (select 1 from private.bots b where b.user_id = p.user_id)
      and (i.code is not null or lower(p.name) = lower(wanted) or (p.listed and starts_with(lower(p.name), lower(wanted)))) order by i.code is not null desc, lower(p.name) = lower(wanted) desc, p.seen_at desc limit 10) x))) c);
end $$;
