-- Just enough of Supabase to run the migrations on an empty local Postgres.
create role anon; create role authenticated; create schema auth;
create table auth.users (id uuid primary key, instance_id uuid, aud text, role text, raw_app_meta_data jsonb, raw_user_meta_data jsonb, created_at timestamptz, updated_at timestamptz, confirmation_token text, recovery_token text, email_change_token_new text, email_change text);
create table auth.identities (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users (id) on delete cascade, provider text, identity_data jsonb, email text generated always as (lower(identity_data ->> 'email')) stored);
create function auth.uid() returns uuid language sql stable as $$ select coalesce(nullif(current_setting('request.uid', true), ''), nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid $$;
grant usage on schema auth, public to anon, authenticated;
