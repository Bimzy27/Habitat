-- A login for the dashboard in Grafana (supabase/grafana.json). It can read the player statistics and nothing else. It cannot sign in until the owner gives it
-- a password in the SQL editor, which is never written down here: alter role grafana_reader login password '...'
create role grafana_reader nologin connection limit 10;
alter role grafana_reader set default_transaction_read_only = on;
alter role grafana_reader set statement_timeout = '15s';
grant usage on schema private to grafana_reader;
grant select on private.activity, private.daily to grafana_reader;
