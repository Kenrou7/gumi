#!/usr/bin/env bash
# Tells the database where the `send-push` Edge Function lives, so it can wake it up the moment a
# notice is created (pg_net) and every minute for reminders. The URL is derived from the project
# ref, so nobody has to load a key or a URL by hand: the function needs no secret from the database
# (it only works through the queue the database holds; see supabase/functions/send-push/index.ts).
#
# Usage: SUPABASE_PROJECT_REF=… configure-push.sh <db-url>
set -euo pipefail

fail() {
  echo "::error::$1"
  exit 1
}

db_url="${1:-}"
[ -n "$db_url" ] || fail "Falta la URL de la base (primer argumento)."
[ -n "${SUPABASE_PROJECT_REF:-}" ] || fail "Falta SUPABASE_PROJECT_REF."

url="https://${SUPABASE_PROJECT_REF}.supabase.co/functions/v1/send-push"

# psql quotes the value (:'url'), so it never gets interpolated into the SQL text.
psql "$db_url" --set ON_ERROR_STOP=1 --set url="$url" -q <<'SQL'
insert into public.push_config (singleton, drain_url) values (true, :'url')
on conflict (singleton) do update set drain_url = excluded.drain_url;
SQL
echo "Envío de push apuntado a $url"
