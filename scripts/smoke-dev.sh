#!/usr/bin/env bash
# Prueba real de lo desplegado en dev: llama a las Edge Functions de verdad (sin respuestas
# falsas) para ver permisos, secrets y configuración del proyecto. Corre al final del Deploy de dev.
# Cada Edge Function o servicio externo nuevo suma su chequeo acá (ver CLAUDE.md, "Prueba real en dev").
# Nunca borra ni modifica datos: las funciones que escriben se llaman solo sin sesión (→ 401).
#
# Variables:
#   SUPABASE_PROJECT_REF   proyecto de dev (o SMOKE_SUPABASE_URL para apuntar a otra URL, ej. local)
#   SUPABASE_PUBLISHABLE_KEY  clave pública del proyecto (para iniciar sesión)
#   SEED_TEST_PASSWORD     contraseña de las cuentas de prueba del seed
#   SMOKE_TEST_EMAIL       cuenta de prueba con la que se inicia sesión (por defecto profe@gumi.test)
#   SMOKE_BUSINESS_SLUG    comercio de los datos de prueba con coordenadas (por defecto gumi)
#   SENTRY_DSN             DSN del proyecto de Sentry (región UE): se le manda un evento de prueba
#   POSTHOG_KEY, POSTHOG_HOST  clave y host de PostHog (región UE): se le manda un evento de prueba.
#                          Opcionales: sin ellas el chequeo se saltea con un aviso (la web tampoco manda nada).
set -euo pipefail

if [ -n "${SMOKE_SUPABASE_URL:-}" ]; then
  supabase_url="${SMOKE_SUPABASE_URL%/}"
else
  : "${SUPABASE_PROJECT_REF:?Falta SUPABASE_PROJECT_REF}"
  supabase_url="https://${SUPABASE_PROJECT_REF}.supabase.co"
fi
: "${SUPABASE_PUBLISHABLE_KEY:?Falta SUPABASE_PUBLISHABLE_KEY}"
: "${SEED_TEST_PASSWORD:?Falta SEED_TEST_PASSWORD}"
: "${SENTRY_DSN:?Falta SENTRY_DSN (variable EXPO_PUBLIC_SENTRY_DSN)}"
base="${supabase_url}/functions/v1"
slug="${SMOKE_BUSINESS_SLUG:-gumi}"
email="${SMOKE_TEST_EMAIL:-profe@gumi.test}"
body_file="$(mktemp)"
trap 'rm -f "$body_file"' EXIT
failed=0

# call <curl args…>: deja el cuerpo en $body_file y escribe "<status> <content-type>".
call() {
  curl -sS --max-time 30 -o "$body_file" -w '%{http_code} %{content_type}\n' \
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

login() {
  local payload status
  payload="$(jq -n --arg email "$email" --arg password "$SEED_TEST_PASSWORD" \
    '{email: $email, password: $password}')"
  read -r status _ < <(call -X POST "$supabase_url/auth/v1/token?grant_type=password" \
    -H 'Content-Type: application/json' --data-binary "$payload")
  if [ "$status" != 200 ]; then
    echo "::error::login de $email: respondió $status $(summary application/json)" >&2
    return 1
  fi
  jq -er .access_token "$body_file"
}

check "business-map (comercio con coordenadas)" 200 "image/" "" \
  "$base/business-map?slug=$slug"
check "business-map (slug inexistente)" 404 "application/json" '.error == "not_found"' \
  "$base/business-map?slug=no-existe-smoke"

# Vista previa de la dirección: POST con coordenadas (sin guardar nada), solo con sesión.
check "business-map vista previa (sin sesión)" 401 "application/json" "" \
  -X POST "$base/business-map" -H 'Content-Type: application/json' \
  --data-binary '{"latitude":-34.60372,"longitude":-58.38159}'

check "geocode-address (sin sesión)" 401 "application/json" "" \
  -X POST "$base/geocode-address" -H 'Content-Type: application/json' \
  --data-binary '{"address":"Corrientes 1234"}'
if token="$(login)"; then
  echo "::add-mask::$token"
  check "geocode-address (con sesión de $email)" 200 "application/json" \
    '.suggestions | length > 0 and all(.latitude | type == "number") and all(.longitude | type == "number")' \
    -X POST "$base/geocode-address" -H "Authorization: Bearer $token" \
    -H 'Content-Type: application/json' --data-binary '{"address":"Corrientes 1234"}'
  check "business-map vista previa (con sesión de $email)" 200 "image/" "" \
    -X POST "$base/business-map" -H "Authorization: Bearer $token" \
    -H 'Content-Type: application/json' --data-binary '{"latitude":-34.60372,"longitude":-58.38159}'
else
  failed=1
fi

# send-push (web push): sin datos ni sesión, repasa la cola. Un 200 con `sent` prueba de verdad que
# la función arranca con sus secrets VAPID (VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT: con
# uno faltante o mal formado responde 500) y que la service role puede pedir el lote
# (`claim_push_batch`). Si había avisos pendientes de gente con push activado, también los manda.
check "send-push (secrets VAPID y cola)" 200 "application/json" 'has("sent")' \
  -X POST "$base/send-push" -H 'Content-Type: application/json' --data-binary '{}'

# Sentry: manda un evento de prueba por el mismo camino que usa la web (envelope del DSN) y espera
# que el proyecto lo acepte; un DSN equivocado o un proyecto borrado se ve acá y no con un error real.
# Va al ambiente "smoke" con huella fija: queda un solo issue, que se puede ignorar.
# No usa `call`: el apikey de Supabase no tiene que viajar a Sentry.
sentry_smoke() {
  if [[ ! "$SENTRY_DSN" =~ ^(https?)://([^@/]+)@([^/]+)/([0-9]+)$ ]]; then
    echo "::error::sentry: el DSN no tiene la forma https://<clave>@<host>/<proyecto>"
    failed=1
    return
  fi
  local scheme="${BASH_REMATCH[1]}" key="${BASH_REMATCH[2]}" host="${BASH_REMATCH[3]}" project="${BASH_REMATCH[4]}"
  local event_id status envelope
  event_id="$(od -An -N16 -tx1 /dev/urandom | tr -d ' \n')"
  envelope="$(printf '{"event_id":"%s"}\n{"type":"event"}\n{"event_id":"%s","level":"info","platform":"javascript","environment":"smoke","fingerprint":["smoke-dev"],"message":"smoke-dev: prueba de reporte de errores (ignorar)"}\n' \
    "$event_id" "$event_id")"
  status="$(curl -sS --max-time 30 -o "$body_file" -w '%{http_code}' -X POST \
    -H "X-Sentry-Auth: Sentry sentry_version=7, sentry_key=$key" \
    -H 'Content-Type: application/x-sentry-envelope' \
    --data-binary "$envelope" "$scheme://$host/api/$project/envelope/" || echo 000)"
  if [ "$status" = 200 ] && jq -e '.id | type == "string"' "$body_file" >/dev/null 2>&1; then
    echo "ok   sentry (evento de prueba en $host): 200 $(summary application/json)"
  else
    echo "::error::sentry ($host): respondió $status $(summary application/json), esperaba 200 con el id del evento"
    failed=1
  fi
}
sentry_smoke

# PostHog: manda un evento de prueba al mismo endpoint que usa la web y espera que lo acepte. Va al
# ambiente "smoke", sin perfil de persona. No usa `call` por lo mismo que Sentry.
posthog_smoke() {
  if [ -z "${POSTHOG_KEY:-}" ] || [ -z "${POSTHOG_HOST:-}" ]; then
    echo "::warning::posthog: faltan las variables EXPO_PUBLIC_POSTHOG_KEY / EXPO_PUBLIC_POSTHOG_HOST: se saltea el chequeo (la web no manda analytics)"
    return
  fi
  local status payload
  payload="$(jq -nc --arg key "$POSTHOG_KEY" '{api_key: $key, event: "smoke-dev", distinct_id: "smoke-dev", properties: {environment: "smoke", "$process_person_profile": false}}')"
  status="$(curl -sS --max-time 30 -o "$body_file" -w '%{http_code}' -X POST \
    -H 'Content-Type: application/json' --data-binary "$payload" "${POSTHOG_HOST%/}/capture/" || echo 000)"
  if [ "$status" = 200 ]; then
    echo "ok   posthog (evento de prueba en ${POSTHOG_HOST%/}): 200 $(summary application/json)"
  else
    echo "::error::posthog (${POSTHOG_HOST%/}): respondió $status $(summary application/json), esperaba 200"
    failed=1
  fi
}
posthog_smoke

# Solo sin sesión: con sesión escribirían (avatar) o borrarían la cuenta de prueba.
for fn in copy-google-avatar delete-account; do
  check "$fn (sin sesión)" 401 "application/json" "" \
    -X POST "$base/$fn" -H 'Content-Type: application/json' --data-binary '{}'
done

exit "$failed"
