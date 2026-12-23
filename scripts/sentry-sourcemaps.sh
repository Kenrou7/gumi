#!/usr/bin/env bash
# Source maps de la web para Sentry (región UE). Corre en el job de la web, después del build con
# `--source-maps`: sube los mapas y SIEMPRE los saca de dist/ antes de publicar (no deben quedar
# públicos en Pages: con ellos cualquiera lee el código original).
#
# Variables:
#   SENTRY_AUTH_TOKEN  token de organización (secret); sin él se avisa y no se sube nada
#   SENTRY_ORG, SENTRY_PROJECT  organización y proyecto (variables del repo)
#   SENTRY_RELEASE     versión que reporta la web (EXPO_PUBLIC_APP_COMMIT: el SHA del commit)
#   SENTRY_URL         por defecto https://de.sentry.io (la organización está en la UE)
# Uso: scripts/sentry-sourcemaps.sh [dist]
set -euo pipefail

dist="${1:-dist}"
export SENTRY_URL="${SENTRY_URL:-https://de.sentry.io}"

remove_maps() {
  find "$dist" -name '*.map' -type f -delete
}
# Pase lo que pase (incluso si la subida falla) los mapas no se publican.
trap remove_maps EXIT

missing=""
for name in SENTRY_AUTH_TOKEN SENTRY_ORG SENTRY_PROJECT SENTRY_RELEASE; do
  if [ -z "${!name:-}" ]; then missing="$missing $name"; fi
done
if [ -n "$missing" ]; then
  echo "::warning::Faltan:$missing. No se subieron los source maps: los errores de Sentry salen sin código original."
  exit 0
fi

# Los mapas llevan un debug id: Sentry los empareja con el código que corrió, sin depender de nombres.
# Una subida fallida avisa pero no frena la web (un job opcional en rojo no puede bloquear el sitio).
if ! npx --no-install sentry-cli sourcemaps upload \
  --org "$SENTRY_ORG" --project "$SENTRY_PROJECT" --release "$SENTRY_RELEASE" \
  "$dist/_expo/static/js/web"; then
  echo "::warning::No se pudieron subir los source maps a Sentry (revisar SENTRY_AUTH_TOKEN, SENTRY_ORG y SENTRY_PROJECT)."
fi
