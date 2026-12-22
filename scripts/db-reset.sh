#!/usr/bin/env bash
# Rebuilds the local database (migrations + supabase/seed.sql) and sets the test accounts'
# password from .env.test (copy .env.test.example). Without it they sign in with the mailed code.
set -euo pipefail

LOCAL_DB_URL="postgresql://postgres:postgres@127.0.0.1:54322/postgres"

supabase db reset
if [ -f .env.test ]; then
  set -a
  # shellcheck disable=SC1091
  . ./.env.test
  set +a
fi
if [ -z "${SEED_TEST_PASSWORD:-}" ]; then
  echo "Sin SEED_TEST_PASSWORD: las cuentas de prueba entran solo con el código por mail (ver .env.test.example)."
  exit 0
fi
bash scripts/set-test-passwords.sh "$LOCAL_DB_URL"
