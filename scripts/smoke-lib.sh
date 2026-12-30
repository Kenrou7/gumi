#!/usr/bin/env bash
# Funciones comunes de los smokes del Deploy (smoke-dev.sh y smoke-prod.sh): llamar a lo desplegado
# de verdad y marcar rojo si algo no responde como se espera. Se usa con `source`; el script que lo
# carga define antes `base`, `supabase_url`, SUPABASE_PUBLISHABLE_KEY y `failed=0`, y termina con
# `exit "$failed"`. Los chequeos de claves que fallan en silencio (Geoapify, VAPID, Resend) viven
# acá para que dev y producción prueben exactamente lo mismo (ver docs/DEPLOY.md).
#
# Variables opcionales de los chequeos:
#   SMOKE_PLACE                 índice del lugar de Geoapify a probar (repetir una falla con el
#                               número que dijo el log); sin él se elige al azar
#   SMOKE_SEED                  semilla del azar (los tests lo fijan)
#   EXPO_PUBLIC_VAPID_PUBLIC_KEY  clave pública VAPID que usa la web: tiene que ser la de la función

body_file="$(mktemp)"
headers_file="$(mktemp)"
trap 'rm -f "$body_file" "$headers_file"' EXIT

# call <curl args…>: deja el cuerpo en $body_file, los headers en $headers_file y escribe
# "<status> <content-type>".
call() {
  curl -sS --max-time 30 -o "$body_file" -D "$headers_file" -w '%{http_code} %{content_type}\n' \
    -H "apikey: $SUPABASE_PUBLISHABLE_KEY" "$@" || echo "000 -"
}

# check <nombre> <status> <content-type (prefijo)> <filtro jq sobre el cuerpo o ""> <curl args…>
check() {
  local name="$1" want_status="$2" want_type="$3" want_body="$4" status type
  shift 4
  read -r status type < <(call "$@")
  if [ "$status" = "$want_status" ] && [[ "$type" == "$want_type"* ]] &&
    { [ -z "$want_body" ] || jq -e "$want_body" "$body_file" >/dev/null 2>&1; }; then
    echo "ok   $name: $status $type $(summary "$type")"
  else
    echo "::error::$name: respondió $status ($type) $(summary "$type"), esperaba $want_status ($want_type) ${want_body}"
    failed=1
  fi
}

# Primeros 200 caracteres del cuerpo si es texto (las imágenes solo dicen su tamaño).
summary() {
  if [[ "$1" == application/json* || "$1" == text/* ]]; then
    head -c 200 "$body_file" | tr '\n' ' '
  else
    echo "($(wc -c <"$body_file" | tr -d ' ') bytes)"
  fi
}

# --- GEOAPIFY_API_KEY -------------------------------------------------------------------------
# business-map?check=<n> dibuja uno de los ~100 lugares públicos fijos (plazas, estaciones…), sin
# datos de ningún comercio. Cada corrida toca uno al azar y el log dice cuál; si falla prueba con
# otro: si el segundo anda es un aviso sobre ese lugar, si fallan los dos es la clave o el servicio.

# Prueba un lugar. Deja en `place_result` qué pasó (para el log) y devuelve 0 si dibujó la imagen.
try_place() {
  local index="$1" status type place
  read -r status type < <(call "$base/business-map?check=$index")
  place="$(sed -n 's/^[Xx]-[Ss]moke-[Pp]lace: *//p' "$headers_file" | tr -d '\r')"
  place_result="lugar n.º $index (${place:-sin nombre}): $status $type"
  [ "$status" = 200 ] && [[ "$type" == image/* ]]
}

smoke_geoapify() {
  local first second
  if [ -n "${SMOKE_PLACE:-}" ]; then
    first="$SMOKE_PLACE"
  else
    [ -z "${SMOKE_SEED:-}" ] || RANDOM="$SMOKE_SEED"
    first=$RANDOM
  fi
  if try_place "$first"; then
    echo "ok   geoapify (business-map?check): $place_result $(summary image/)"
    return
  fi
  local first_result="$place_result"
  # La diferencia (1 a 50) es menor que la cantidad de lugares: nunca cae en el mismo.
  second=$((first + 1 + RANDOM % 50))
  if try_place "$second"; then
    echo "::warning::geoapify: falló el $first_result pero anduvo el $place_result: avisa de esa dirección, no de la clave (repetir con SMOKE_PLACE=$first)"
  else
    echo "::error::geoapify (GEOAPIFY_API_KEY o el servicio): fallaron los dos intentos: $first_result y $place_result $(summary application/json)"
    failed=1
  fi
}

# --- VAPID (web push) -------------------------------------------------------------------------
# Un 200 con `sent` prueba que send-push arranca con sus secrets VAPID (con uno faltante o mal
# formado responde 500) y que la service role puede pedir el lote (`claim_push_batch`). Si había
# avisos pendientes de gente con push activado, también los manda. Además, la clave pública que usa
# la web tiene que ser la de la función: si no, las suscripciones nuevas nunca reciben nada.
smoke_vapid() {
  check "send-push (secrets VAPID y cola)" 200 "application/json" 'has("sent")' \
    -X POST "$base/send-push" -H 'Content-Type: application/json' --data-binary '{}'
  local status type function_key web_key="${EXPO_PUBLIC_VAPID_PUBLIC_KEY:-}"
  read -r status type < <(call -X POST "$base/send-push" \
    -H 'Content-Type: application/json' --data-binary '{"check":"vapid"}')
  function_key="$(jq -r '.vapid_public_key // empty' "$body_file" 2>/dev/null || true)"
  if [ "$status" != 200 ] || [ -z "$function_key" ]; then
    echo "::error::send-push (clave pública VAPID): respondió $status ($type) $(summary "$type"), esperaba 200 con vapid_public_key"
    failed=1
  elif [ -z "$web_key" ]; then
    echo "::warning::vapid: falta la variable EXPO_PUBLIC_VAPID_PUBLIC_KEY: no se puede comparar con la clave de la función (la web no ofrece push)"
  elif [ "$web_key" != "$function_key" ]; then
    echo "::error::vapid: la clave pública de la web (EXPO_PUBLIC_VAPID_PUBLIC_KEY, ${web_key:0:8}…) no es la de la función send-push (VAPID_PUBLIC_KEY, ${function_key:0:8}…): los avisos push no le llegarían a nadie"
    failed=1
  else
    echo "ok   vapid: la web y send-push usan la misma clave pública (${function_key:0:8}…)"
  fi
}

# --- RESEND_API_KEY de delete-account ------------------------------------------------------------
# Es otra clave que la del SMTP de Auth y vive solo en los secrets de Supabase. La función le pide a
# Resend un mail sin campos: si autentica lo rechaza por validación y no manda nada.
smoke_resend_key() {
  check "delete-account (clave de Resend)" 200 "application/json" '.resend_key == "valid"' \
    -X POST "$base/delete-account" -H 'Content-Type: application/json' --data-binary '{"check":"resend"}'
}
