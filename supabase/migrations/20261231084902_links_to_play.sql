-- The links lead Android phones straight to Google Play now, so that is counted too (step "store"), and streakbound.com/play is one more link, for the end of videos and QR codes.
alter table private.visits drop constraint visits_source_check, add constraint visits_source_check check (source in ('tiktok', 'instagram', 'youtube', 'x', 'facebook', 'threads', 'reddit', 'discord', 'play')),
  drop constraint visits_step_check, add constraint visits_step_check check (step in ('click', 'store', 'hero', 'account', 'back'));
create or replace view private.links as select day, source, post, coalesce(sum(n) filter (where step = 'click'), 0)::integer as clicks, coalesce(sum(n) filter (where step = 'hero'), 0)::integer as heroes,
  coalesce(sum(n) filter (where step = 'account'), 0)::integer as accounts, coalesce(sum(n) filter (where step = 'back'), 0)::integer as back, coalesce(sum(n) filter (where step = 'store'), 0)::integer as store from private.visits group by day, source, post;
