#!/usr/bin/env bash
# Turns on, in dev, the features that production keeps off (app_setting 'feature_*'), so dev shows
# them without manual steps. Runs on every dev deploy; never against production, where each one is
# turned on by hand: update public.app_setting set int_value = 1 where key = 'feature_<name>';
#
# Usage: [DEPLOY_ENV=development] enable-dev-features.sh <db-url>
set -euo pipefail

fail() {
  echo "::error::$1"
  exit 1
}

db_url="${1:-}"
[ -n "$db_url" ] || fail "Falta la URL de la base (primer argumento)."
[ "${DEPLOY_ENV:-}" != "production" ] || fail "Las funciones de prueba nunca se prenden solas en producción."

psql "$db_url" --set ON_ERROR_STOP=1 -q <<'SQL'
update public.app_setting set int_value = 1 where key = 'feature_free_hours';
SQL
echo "Funciones de dev prendidas."
