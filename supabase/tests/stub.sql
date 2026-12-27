-- Just enough of Supabase to run the migrations on an empty local Postgres.
create role anon; create role authenticated; create schema auth; create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
grant usage on schema auth, public to anon, authenticated;
