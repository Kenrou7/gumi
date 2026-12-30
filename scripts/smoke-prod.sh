#!/usr/bin/env bash
# Prueba real de las claves de producción que hoy fallan en silencio: Geoapify (mapas), VAPID (web
# push) y la clave de Resend de delete-account. Corre al final del Deploy de main y todos los días
# (.github/workflows/daily-keys.yml), porque una clave puede vencer entre un Deploy y otro.
# No usa cuentas de prueba ni datos de comercios: los mapas son lugares públicos fijos y nada se
# escribe ni se manda (ver docs/DEPLOY.md, "Smoke de producción").
#
# Variables:
#   SUPABASE_PROJECT_REF   proyecto de producción (o SMOKE_SUPABASE_URL para apuntar a otra URL)
#   SUPABASE_PUBLISHABLE_KEY  clave pública del proyecto
#   EXPO_PUBLIC_VAPID_PUBLIC_KEY  clave pública VAPID que usa la web
#   SMOKE_PLACE, SMOKE_SEED  lugar de Geoapify a probar / semilla del azar (ver smoke-lib.sh)
set -euo pipefail

if [ -n "${SMOKE_SUPABASE_URL:-}" ]; then
  supabase_url="${SMOKE_SUPABASE_URL%/}"
else
  : "${SUPABASE_PROJECT_REF:?Falta SUPABASE_PROJECT_REF}"
  supabase_url="https://${SUPABASE_PROJECT_REF}.supabase.co"
fi
: "${SUPABASE_PUBLISHABLE_KEY:?Falta SUPABASE_PUBLISHABLE_KEY}"
base="${supabase_url}/functions/v1"
failed=0

source "$(dirname "${BASH_SOURCE[0]}")/smoke-lib.sh"

smoke_geoapify
smoke_vapid
smoke_resend_key

exit "$failed"
