#!/usr/bin/env bash
# Sets the password of the seed's test accounts (*@gumi.test) from SEED_TEST_PASSWORD.
# The repo is public, so the password never lives in it: locally it comes from .env.test, in dev
# from a secret of the `development` Environment. Never runs against production.
#
# Usage: SEED_TEST_PASSWORD=… [DEPLOY_ENV=development] set-test-passwords.sh <db-url>
set -euo pipefail

fail() {
  echo "::error::$1"
  exit 1
}

db_url="${1:-}"
[ -n "$db_url" ] || fail "Falta la URL de la base (primer argumento)."
[ "${DEPLOY_ENV:-}" != "production" ] || fail "Las cuentas de prueba nunca se tocan en producción."
[ -n "${SEED_TEST_PASSWORD:-}" ] ||
  fail "Falta SEED_TEST_PASSWORD (local: .env.test; dev: secret del Environment development)."

# psql reads the value as a variable (:'pw' quotes it), so it never appears in the command line.
psql "$db_url" --set ON_ERROR_STOP=1 --set pw="$SEED_TEST_PASSWORD" -q <<'SQL'
update auth.users
set encrypted_password = extensions.crypt(:'pw', extensions.gen_salt('bf'))
where email like '%@gumi.test';
SQL
echo "Contraseña de las cuentas de prueba actualizada."
