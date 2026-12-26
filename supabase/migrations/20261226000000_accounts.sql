-- One row per habit, tick, meal, weigh-in and so on. The app merges them on each device.
create sequence if not exists public.records_seq;

create table public.records (
  user_id   uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  key       text        not null check (length(key) between 1 and 300),
  data      jsonb       check (pg_column_size(data) < 200000), -- null means deleted
  edited_at timestamptz not null,
  seq       bigint      not null default nextval('public.records_seq'),
  primary key (user_id, key)
);
create index records_user_seq on public.records (user_id, seq);

alter table public.records enable row level security;
create policy "Read your own records" on public.records for select to authenticated using (user_id = (select auth.uid()));
create policy "Add your own records" on public.records for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Change your own records" on public.records for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

revoke all on public.records from anon, authenticated;
grant select, insert, update on public.records to authenticated;
revoke all on sequence public.records_seq from anon, authenticated;
grant usage on sequence public.records_seq to authenticated;

-- Saves a batch. The newest edit of each record wins, whichever device it came from.
create function public.push_records(changes jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  if jsonb_typeof(changes) <> 'array' or jsonb_array_length(changes) > 500 then raise exception 'Send at most 500 changes'; end if;
  -- One batch at a time per person, so seq always rises in the order that batches become visible.
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 0));
  insert into public.records as r (user_id, key, data, edited_at, seq)
  select auth.uid(), c.key, nullif(c.data, 'null'::jsonb), least(c.edited_at, now() + interval '1 minute'), nextval('public.records_seq')
  from jsonb_to_recordset(changes) as c (key text, data jsonb, edited_at timestamptz)
  on conflict (user_id, key) do update
    set data = excluded.data, edited_at = excluded.edited_at, seq = excluded.seq
    where excluded.edited_at >= r.edited_at;
end $$;
revoke all on function public.push_records(jsonb) from public, anon;
grant execute on function public.push_records(jsonb) to authenticated;

-- Removes the signed-in person's account. Their records go with it.
create function public.delete_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.delete_account() from public, anon;
grant execute on function public.delete_account() to authenticated;
