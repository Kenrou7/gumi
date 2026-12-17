#!/usr/bin/env bash
# Stops a deploy that would touch the wrong Supabase project. The `development` Environment falls
# back to the repository-level secrets (production's) for anything it does not define, so a missing
# dev secret would silently deploy dev's code against production. The refs are public identifiers
# (they are also in supabase/config.jsonc), so pinning them here is safe.
#
# Usage: DEPLOY_ENV=development|production SUPABASE_PROJECT_REF=… APP_URL=… check-deploy-target.sh
set -euo pipefail

PROD_REF="opgxdekskpyxpzfolshj"
DEV_REF="mnbzykabnqwaulhlhbdf"
DEV_URL="https://dev.gumi.ar"

fail() {
  echo "::error::$1"
  exit 1
}

case "${DEPLOY_ENV:-}" in
  production)
    [ "${SUPABASE_PROJECT_REF:-}" = "$PROD_REF" ] ||
      fail "El Environment production apunta a un proyecto de Supabase que no es el de producción."
    ;;
  development)
    [ "${SUPABASE_PROJECT_REF:-}" != "$PROD_REF" ] ||
      fail "El Deploy de dev tiene el ref de producción: falta SUPABASE_PROJECT_REF en el Environment development."
    [ "${SUPABASE_PROJECT_REF:-}" = "$DEV_REF" ] ||
      fail "SUPABASE_PROJECT_REF del Environment development no es el proyecto de dev."
    [ "${APP_URL:-}" = "$DEV_URL" ] ||
      fail "EXPO_PUBLIC_APP_URL del Environment development tiene que ser $DEV_URL."
    ;;
  *)
    fail "DEPLOY_ENV desconocido: '${DEPLOY_ENV:-}'. Solo se despliega main (production) y dev (development)."
    ;;
esac
