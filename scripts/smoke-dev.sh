#!/usr/bin/env bash
# Prueba real de lo desplegado en dev: llama a las Edge Functions de verdad (sin respuestas
# falsas) para ver permisos, secrets y configuración del proyecto. Corre al final del Deploy de dev.
# Cada Edge Function o servicio externo nuevo suma su chequeo acá (ver CLAUDE.md, "Prueba real en dev").
#
# Variables: SUPABASE_PROJECT_REF (obligatoria), SMOKE_BUSINESS_SLUG (comercio de los datos de
# prueba con coordenadas; por defecto estudio-gumi).
set -euo pipefail

: "${SUPABASE_PROJECT_REF:?Falta SUPABASE_PROJECT_REF}"
base="https://${SUPABASE_PROJECT_REF}.supabase.co/functions/v1"
slug="${SMOKE_BUSINESS_SLUG:-estudio-gumi}"
failed=0

# check <nombre> <status esperado> <content-type esperado (prefijo)> <url>
check() {
  local name="$1" want_status="$2" want_type="$3" url="$4" status type
  read -r status type < <(curl -sS --max-time 30 -o /dev/null -w '%{http_code} %{content_type}\n' "$url" || echo "000 -")
  if [ "$status" = "$want_status" ] && [[ "$type" == "$want_type"* ]]; then
    echo "ok   $name: $status $type"
  else
    echo "::error::$name: respondió $status ($type), esperaba $want_status ($want_type)"
    failed=1
  fi
}

check "business-map (comercio con coordenadas)" 200 "image/" "$base/business-map?slug=$slug"
check "business-map (slug inexistente)" 404 "application/json" "$base/business-map?slug=no-existe-smoke"

exit "$failed"
