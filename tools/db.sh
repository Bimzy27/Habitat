#!/usr/bin/env bash
# Runs every migration on an empty throwaway Postgres, then the tests in supabase/tests. Never touches the live database.
#   npm run db
set -euo pipefail
cd "$(dirname "$0")/.."; B=$(ls -d /usr/lib/postgresql/*/bin | tail -1); D=$(mktemp -d); as() { if [ "$(id -u)" = 0 ]; then chown postgres "$D"; su postgres -c "$1"; else bash -c "$1"; fi; }
trap 'as "$B/pg_ctl -D $D/d -m immediate stop >/dev/null" || true; rm -rf "$D"' EXIT
as "$B/initdb -U postgres -D $D/d -A trust >/dev/null && $B/pg_ctl -w -D $D/d -o '-k $D -c listen_addresses=' -l $D/log start >/dev/null"
psql -qX -h "$D" -U postgres -v ON_ERROR_STOP=1 $(printf -- '-f %s ' supabase/tests/stub.sql supabase/migrations/*.sql supabase/tests/players.sql $(ls supabase/tests/*.sql | grep -v -e /stub -e /players)) > "$D/out" 2>"$D/err" || { cat "$D/err"; exit 1; }
grep '^All good' "$D/out"
