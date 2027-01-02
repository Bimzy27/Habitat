-- Do new players stay? One more sum beside the two in private.opens: how many were back a week or more after they made their hero, each counted once, at the first opening from day 7 on.
-- The day-by-day ages could not say it: who comes on day 8 and day 9 is two openings there. The device sends nothing new, count_open works it out from what it gets and keeps only the sum.
alter table private.opens drop constraint opens_what_check, add constraint opens_what_check check (what in ('gap', 'age', 'kept'));

create or replace function public.count_open(platform text, day date, gap integer, age integer) returns void language plpgsql security definer set search_path = '' as $$
begin
  if count_open.day is null or abs(count_open.day - (now() at time zone 'utc')::date) > 1 or (gap = 0) is distinct from (age = 0) and gap <> 32 then return; end if;
  if exists (select 1 from private.private_players p where p.user_id = auth.uid()) then return; end if;
  insert into private.opens as o (day, platform, what, days) values (count_open.day, count_open.platform, 'gap', least(gap, 32)), (count_open.day, count_open.platform, 'age', least(age, 91))
  on conflict on constraint opens_pkey do update set n = o.n + 1 where o.n < 10000000;
  -- The opening before this one was in the first week, so this is the first after it. Later than day 30 is somebody who came back, not somebody who stayed.
  if age between 7 and 30 and gap between 1 and 30 and age - gap between 0 and 6 then
    insert into private.opens as o (day, platform, what, days) values (count_open.day, count_open.platform, 'kept', age)
    on conflict on constraint opens_pkey do update set n = o.n + 1 where o.n < 10000000;
  end if;
end $$;

-- One line for each day heroes were made and each platform: how many there were, and how many of them played again 7 to 13 days later. A day is settled once 14 days are over.
-- Somebody who plays on the web and in the app is two here, because nothing ties devices together.
create view private.stayed as
  select o.day - o.days as first, o.platform, coalesce(sum(o.n) filter (where o.what = 'age' and o.days = 0), 0)::integer as new, coalesce(sum(o.n) filter (where o.what = 'kept' and o.days <= 13), 0)::integer as stayed,
    o.day - o.days + 13 < (now() at time zone 'Australia/Adelaide')::date as settled
  from private.opens o where o.what in ('age', 'kept') and o.days <= 13 group by 1, 2 having coalesce(sum(o.n) filter (where o.what = 'age' and o.days = 0), 0) > 0;
revoke all on private.stayed from public, anon, authenticated;
grant select on private.stayed to grafana_reader;
