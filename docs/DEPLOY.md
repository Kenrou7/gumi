# Deploy: qué usa cada paso y qué permisos necesita

## Qué dispara el Deploy y desde qué archivo corre

El [Deploy](../.github/workflows/deploy.yml) es un workflow reutilizable (`workflow_call`): es el **último job** de [`ci.yml`](../.github/workflows/ci.yml) en un **push** a `main` o a `dev` de este repo (con `secrets: inherit`), o corre a mano (`workflow_dispatch`) desde una de esas dos ramas. Cualquier otra rama, un PR o un fork no despliega. Como lo llama `ci.yml`, **corre el `deploy.yml` del commit publicado**: un cambio al Deploy mergeado en `dev` se usa en el Deploy de dev, sin esperar a `main` (antes, `workflow_run` usaba siempre el de `main`).

Qué tests corren antes (para gastar pocos minutos de Actions por carta):

| Evento | Qué corre |
|---|---|
| PR a `dev` (cartas) | `check` (lint, formato, tipos, unitarios, build) y `e2e (smoke)`: pgTAP (`db:test`, incluye privacidad) + los specs marcados `@smoke` (`npm run e2e:smoke`). Un push nuevo al PR cancela la corrida vieja. |
| PR a `main` (la salida del tren) | `check` y `e2e (full)`: pgTAP + todos los specs. Si queda en rojo, no hay salida. |
| Push a `dev` / `main` | Primero `gate` (`scripts/ci-gate.sh`): si el commit es el merge de un PR cuyo CI pasó sobre su última versión y que estaba al día con la base, **no repite los tests** y va directo al Deploy. Si no (push directo, PR desactualizado, sin CI), corre `check` + e2e como un PR y despliega si pasan. |
| De noche (`nightly-e2e.yml`, 03:00 AR) | `e2e` completo sobre `dev`, solo si `dev` cambió desde la última corrida. Un rojo avisa que una carta rompió `dev`. |
| Cambios solo en `docs/`, `.agent/` o `*.md` | No corren tests en el PR (`paths-ignore`); el push igual despliega. |

Para que el `gate` reconozca un PR, sus jobs se llaman `check` y `e2e (smoke)` / `e2e (full)`: no renombrarlos sin cambiar el script. Para que lo probado en el PR sea lo que entra, el gate exige que el PR contenga el commit sobre el que se mergeó; además conviene activar en GitHub "Require branches to be up to date before merging" en `dev` (ajuste del repo, lo hace el dueño). `supabase start` en el e2e excluye studio, imgproxy, logflare, vector, postgres-meta y supavisor (nada del e2e los usa) y el navegador de Playwright se cachea.

Sin permisos ni secrets nuevos: el `gate` usa el `GITHUB_TOKEN` (`contents`, `pull-requests` y `checks` en lectura).

## Entornos

| Rama | Dominio | Supabase | Environment de GitHub | Pages |
|---|---|---|---|---|
| `main` | https://gumi.ar | `opgxdekskpyxpzfolshj` (producción) | `production` | rama de producción |
| `dev` | https://dev.gumi.ar | `mnbzykabnqwaulhlhbdf` (`gumi-dev`) | `development` | preview de la rama `dev` (dominio `dev.gumi.ar` en Pages → Custom domains) |

- **Producción** usa los secrets y variables del nivel repo (el Environment `production` está vacío y cae a ellos).
- **dev** usa el Environment `development`, que los pisa: secrets `SUPABASE_DB_PASSWORD`, `SUPABASE_PROJECT_REF`, `SUPABASE_ACCESS_TOKEN`, `SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID`, `SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET`, `RESEND_API_KEY`, `SEED_TEST_PASSWORD` (solo dev: contraseña de las cuentas de prueba); variables `EXPO_PUBLIC_APP_URL` (`https://dev.gumi.ar`), `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `EXPO_PUBLIC_GOOGLE_AUTH_ENABLED`, `SUPABASE_POOLER_HOST`. `CLOUDFLARE_API_TOKEN` y `CLOUDFLARE_ACCOUNT_ID` son los del nivel repo (mismo proyecto de Pages).
- **Guarda contra mezclar entornos:** un secret que falta en `development` toma el del repo, que es el de producción. Por eso `scripts/check-deploy-target.sh` corre al principio de cada job y frena el Deploy de dev si `SUPABASE_PROJECT_REF` no es el proyecto de dev (en particular si es el de producción) o si `EXPO_PUBLIC_APP_URL` no es `https://dev.gumi.ar`; en producción frena si el ref no es el de producción. El job de la web además exige que `EXPO_PUBLIC_SUPABASE_URL` sea el proyecto del ref.
- **Datos legales (Términos y Privacidad):** variables `EXPO_PUBLIC_LEGAL_OWNER_NAME`, `EXPO_PUBLIC_LEGAL_TAX_ID` (CUIT/CUIL), `EXPO_PUBLIC_LEGAL_ADDRESS` y `EXPO_PUBLIC_LEGAL_EMAIL`, a nivel repo (valen para dev y producción). Son datos de una persona: nunca van en el código, en commits ni en comentarios (el repo es público). El job de la web las pasa al build y falla si falta alguna; en local, tests y CI se usan los valores de ejemplo de `src/features/legal/legalEntity.ts`.
- **Config de Auth:** `supabase/config.jsonc` tiene `remotes.production` y `remotes.development` (mismos cuidados: confirmación de mail, SMTP de Resend, 30 mails/h; dev suma "[dev]" a los asuntos). El job de Auth usa el remote cuyo `project_id` es el `SUPABASE_PROJECT_REF` del entorno.
- **Qué marca a dev:** la web se compila con `EXPO_PUBLIC_ENV=development` (lo pone el workflow según la rama): muestra la franja "Entorno de prueba", y publica `robots.txt` con `Disallow: /`, la cabecera `X-Robots-Tag: noindex` y un `<meta name="robots">`.
- **Marca y buscadores:** el paso `scripts/pages-seo.mjs` del job de la web usa `EXPO_PUBLIC_APP_URL` (ya existente) para el `sitemap.xml`, el `robots.txt`, el canonical y las vistas previas (Open Graph); sin permisos ni secrets nuevos. Los íconos se regeneran a mano con `node scripts/generate-brand-assets.mjs` (el resultado está en el repo). Las direcciones `*.pages.dev` llevan `X-Robots-Tag: noindex`.
- **Vista previa de cada comercio (Pages Function):** `functions/[slug].js` se publica junto con `dist` en el mismo `wrangler pages deploy` (busca `functions/` en la raíz del repo); sin permisos ni secrets nuevos. Al pedir `/<slug>` pregunta a `get_public_business` (la misma RPC pública de la página, con la clave publicable) y cambia en el HTML el título, la descripción, la imagen (el logo, desde el bucket público `business-logos`) y el canonical, y suma `LocalBusiness`; guarda el resultado 10 minutos en la caché de Cloudflare. La dirección de Supabase y la clave publicable las lee de `dist/preview-config.json`, que escribe `pages-seo.mjs` con `EXPO_PUBLIC_SUPABASE_URL` y `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (ya están en el job de la web; son públicas, van en el bundle igual). Si algo falla (comercio inexistente o pausado, Supabase caído) la página sale con la vista previa genérica de Gumi y el error queda en el log de la Function. El smoke de dev pide `dev.gumi.ar/<slug>` y queda en rojo si el `og:title` no trae el nombre del comercio.
- La integración de Supabase con GitHub no se usa: el Deploy es el único que despliega.

### Datos de prueba en dev

El seed es el mismo de local (`supabase/seed.sql`: comercio Estudio Gumi, `profe@gumi.test`, `ana@gumi.test`, `beto@gumi.test`, clases de Alfarería y Alfarería en torno). La contraseña de esas cuentas no está en el repo (es público): es el secret `SEED_TEST_PASSWORD` del Environment `development`, y cada Deploy de dev la vuelve a poner (`scripts/set-test-passwords.sh`), así que cambiar el secret la cambia en el próximo Deploy. En local sale de `.env.test` (ver `.env.test.example`) con `npm run db:reset`. Se carga a mano: Actions → Deploy → Run workflow → rama `dev` → tildar "Cargar los datos de prueba". El job `seed` falla si la rama es `main` (nunca toca producción) y no es idempotente: una segunda vez falla por los usuarios duplicados (para recargar, vaciar antes los datos de dev).

### Hotfix de producción

1. `git checkout main && git pull`, arreglar y commitear ahí (`main` es lo que corre en producción).
2. `git push origin main`: el Deploy publica producción.
3. Traer el arreglo a dev: `git checkout dev && git merge main && git push`.

Pasar cambios de `dev` a `main`: ver el README.
**Siempre se publica la punta de la rama:** el job `tip` consulta con el `GITHUB_TOKEN` (permiso `contents: read`, sin secrets nuevos) cuál es la punta de la rama y, si el commit de ese Deploy ya no lo es, el resto no corre (aviso "ya no es la punta") porque el Deploy de la punta lo reemplaza. A mano siempre publica.
Cada job lo vuelve a chequear: el CI de un PR (aunque la rama se llame `main`) o de un fork nunca dispara el Deploy, porque correría su código con estos secrets.
Esta tabla es la fuente de verdad de los secrets y variables de GitHub y de los permisos de cada token.
Si una carta suma, cambia o deja de usar un secret, variable o comando que necesita permisos, se actualiza acá en la misma carta (ver la regla en `CLAUDE.md`).

## Pasos

| Paso (job) | Comando | Secrets / variables |
|---|---|---|
| Migraciones de Supabase | `supabase db push --db-url …` y, después, `scripts/configure-push.sh` (`psql`: guarda en `push_config` la URL de `send-push` del proyecto, derivada de `SUPABASE_PROJECT_REF`) | `SUPABASE_DB_PASSWORD`, `SUPABASE_PROJECT_REF`, var `SUPABASE_POOLER_HOST` |
| Contraseña de las cuentas de prueba (solo dev, en cada Deploy) | `psql` vía `scripts/set-test-passwords.sh` | `SUPABASE_DB_PASSWORD`, `SUPABASE_PROJECT_REF`, var `SUPABASE_POOLER_HOST`, `SEED_TEST_PASSWORD` |
| Funciones que producción tiene apagadas (solo dev, en cada Deploy; job `test-accounts`) | `psql` vía `scripts/enable-dev-features.sh` (pone `feature_*` en 1 en `app_setting`; se niega con `DEPLOY_ENV=production`) | `SUPABASE_DB_PASSWORD`, `SUPABASE_PROJECT_REF`, var `SUPABASE_POOLER_HOST`: ninguno nuevo |
| Datos de prueba (solo dev, a mano) | `psql … -f supabase/seed.sql` y `scripts/set-test-passwords.sh` | `SUPABASE_DB_PASSWORD`, `SUPABASE_PROJECT_REF`, var `SUPABASE_POOLER_HOST`, `SEED_TEST_PASSWORD` |
| Edge Functions de Supabase | `supabase functions deploy --use-api` | `SUPABASE_ACCESS_TOKEN`, `SUPABASE_PROJECT_REF` |
| Prueba real de las Edge Functions (solo dev, después de publicarlas) | `scripts/smoke-dev.sh` (`curl` a las funciones y login de `profe@gumi.test`) | `SUPABASE_PROJECT_REF`, `SEED_TEST_PASSWORD`, vars `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `EXPO_PUBLIC_APP_URL`, `EXPO_PUBLIC_SENTRY_DSN` (evento de prueba a Sentry), `EXPO_PUBLIC_POSTHOG_KEY` y `EXPO_PUBLIC_POSTHOG_HOST` (evento de prueba a PostHog; opcionales: sin ellas se saltea con un aviso) |
| Prueba real de las claves (solo producción, después de publicar funciones y web; y todos los días en `daily-keys.yml`) | `scripts/smoke-prod.sh` (mismos chequeos de claves que dev, ver "Qué prueba cada clave") | `SUPABASE_PROJECT_REF`, vars `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `EXPO_PUBLIC_APP_URL` y `EXPO_PUBLIC_VAPID_PUBLIC_KEY` (opcional: sin ella se avisa y no se compara). El diario suma `RESEND_API_KEY`, `SUPABASE_ACCESS_TOKEN`, los dos secrets de Google y la var `EXPO_PUBLIC_GOOGLE_AUTH_ENABLED`: ninguno nuevo |
| Cambio de mail con mails reales (solo dev, mismo job `smoke`) | `scripts/smoke-email-change.mjs` (lee la casilla de prueba por IMAP con `imapflow`; borra la cuenta con `delete-account`) | var `TEST_INBOX_USER` (casilla Gmail de prueba, Environment `development`) y secret `TEST_INBOX_APP_PASSWORD` (contraseña de aplicación de Google, solo IMAP); más `SUPABASE_PROJECT_REF` y `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Si faltan, el paso falla |
| Configuración de Auth de Supabase | login SMTP a Resend con la clave, prueba del secret de Google (`scripts/check-google-secret.mjs`, un pedido a `oauth2.googleapis.com/token`), `supabase config diff`, `supabase config push` y lectura de la config de Auth para revisar la clave (sube lo que declara `supabase/config.jsonc`: api, db, storage, auth) | `SUPABASE_ACCESS_TOKEN`, `SUPABASE_PROJECT_REF`, `SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID`, `SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET`, `RESEND_API_KEY` (contraseña del SMTP de Resend), var `EXPO_PUBLIC_APP_URL` |
| Web en Cloudflare Pages | build (con `--source-maps`) + `scripts/sentry-sourcemaps.sh` + `wrangler pages deploy` | `CLOUDFLARE_API_TOKEN`, secret `SENTRY_AUTH_TOKEN` (solo en el paso de source maps), vars `SENTRY_ORG`, `SENTRY_PROJECT`, `EXPO_PUBLIC_SENTRY_DSN` (opcional: sin ella la web no reporta errores), `EXPO_PUBLIC_POSTHOG_KEY` y `EXPO_PUBLIC_POSTHOG_HOST` (opcionales: sin ellas la web no mide el uso), `CLOUDFLARE_ACCOUNT_ID`, `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `EXPO_PUBLIC_APP_URL`, `EXPO_PUBLIC_GOOGLE_AUTH_ENABLED`, `EXPO_PUBLIC_VAPID_PUBLIC_KEY` (opcional: sin ella la web no ofrece los avisos con push), `EXPO_PUBLIC_LEGAL_OWNER_NAME`, `EXPO_PUBLIC_LEGAL_TAX_ID`, `EXPO_PUBLIC_LEGAL_ADDRESS`, `EXPO_PUBLIC_LEGAL_EMAIL` (los cuatro obligatorios: sin alguno, el job falla) |

### Pantallas de versiones anteriores y 404

El paso "Conservar los archivos de la versión anterior y 404 real" del job de la web (`scripts/pages-keep-assets.mjs`, antes de `_redirects` y `_headers`) resuelve el "Something went wrong" de una pestaña abierta durante un Deploy:

- **Archivos viejos:** baja de la web publicada (`EXPO_PUBLIC_APP_URL`, sin autenticación) las pantallas `/_expo/static/js/web/*.js` que usa la versión actual, las copia al `dist` nuevo y las anota en `/_expo/kept.json` (con la fecha en que se vieron). Se conservan 7 días y como máximo 3000 archivos (Pages admite 20.000 por publicación). Si no puede leer la web publicada, avisa (`::warning::`) y publica igual: nunca falla el Deploy.
- **404 real:** suma `404.html` (copia de `+not-found.html`). Sin ese archivo Pages trata el sitio como SPA y responde `index.html` con 200 a cualquier archivo que no existe, y el navegador (con `nosniff`) no lo ejecuta. Con él, un `/_expo/…` faltante responde 404.
- Sin secrets, variables ni permisos nuevos.

`db push` usa la contraseña de la base: no depende de los permisos del token.

Las actions de terceros van fijadas por SHA de commit (con la versión en un comentario) y `wrangler` es una devDependency con versión exacta que corre con `npx --no-install`: un tag o una versión comprometida no corre con estos secrets. `.github/dependabot.yml` abre cada semana el PR que mueve los SHA; no usa secrets nuevos. Para subir `wrangler`, `npm install --save-dev --save-exact wrangler@<versión>`.

## `SUPABASE_ACCESS_TOKEN`

Token personal con alcance (Supabase → Account → Access Tokens), limitado al proyecto de producción.
Solo funciona si la cuenta que lo genera es Owner o Admin: un token nunca tiene más permisos que su cuenta.

| Permiso | Nivel | Lo usa |
|---|---|---|
| Edge Functions | Read and write | `functions deploy` |
| Auth config | Read and write | `config diff` / `config push` |
| Project settings | Read and write | `config push` (Supabase lo exige para cambiar la config de Auth) |
| Data API config | Read and write | `config push` (sección `api`) |
| Database config | Read and write | `config push` (sección `db`) |
| Storage config | Read and write | `config push` (sección `storage`) |
| Database | Read only | `config diff` / `config push` (leen `GET /v2/projects/{ref}/config`, que lo exige) |
| Network restrictions | Read only | `config diff` |
| Connection pooling | Read only | `config diff` |
| SSL enforcement | Read only | `config diff` |
| Realtime config | Read only | `config diff` |
| Add-ons | Read only | `config push` (lista los add-ons antes de escribir: `infra_add_ons_read`) |

Lo que no hace falta (no darlo): Migrations, API keys, Edge function secrets, permisos de organización o facturación.
Database (Read only) permite consultas de solo lectura sobre los datos: no suma exposición, porque `SUPABASE_DB_PASSWORD` (también en GitHub) ya da acceso completo a la base.
Si se suma `supabase secrets set` al Deploy, hace falta Edge function secrets (Read and write).

**Secret de las Edge Functions `geocode-address` y `business-map`:** `GEOAPIFY_API_KEY` (clave de Geoapify para el autocompletado de direcciones y para el mapa chico de la página del comercio). `business-map` es pública (sin JWT: `functions.business-map.verify_jwt = false` en `supabase/config.jsonc`, porque la página se ve sin sesión); su `POST` con coordenadas (vista previa al elegir la dirección) verifica la sesión adentro y limita a 20 pedidos por minuto por cuenta; no suma secrets ni permisos nuevos, el token de Edge Functions ya la despliega. No pasa por GitHub ni por el Deploy: se carga a mano en cada proyecto de Supabase (dev y producción) en Edge Functions → Secrets, o con `supabase secrets set GEOAPIFY_API_KEY=… --project-ref <ref>`. Sin ella la función responde 500 (`misconfigured`).

**Web push (Edge Function `send-push`, claves VAPID):** un par de claves por entorno (dev y producción distintos: un dispositivo suscripto con la clave de un entorno no recibe del otro).

| Qué | Dónde | Lo usa |
|---|---|---|
| `EXPO_PUBLIC_VAPID_PUBLIC_KEY` | variable de GitHub: Environment `development` para dev, nivel repo para producción | build de la web (va en el bundle: es pública por diseño) |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | secrets de Edge Functions de cada proyecto de Supabase (mismo par que la variable de arriba) | `send-push` |
| `VAPID_SUBJECT` | secret de Edge Functions de cada proyecto: `mailto:contacto@gumi.ar` | `send-push` (lo ve el servicio de push de Google/Mozilla/Apple) |

Como Geoapify y Resend, los secrets de la función no pasan por el Deploy: se cargan a mano en cada proyecto (Edge Functions → Secrets, o `supabase secrets set … --project-ref <ref>`). Sin ellos `send-push` responde 500 `misconfigured` y el smoke de dev queda en rojo. El Deploy no necesita ningún permiso nuevo: `functions deploy` ya publica la función y `scripts/configure-push.sh` usa la contraseña de la base que ya tiene.

`send-push` no pide JWT (`verify_jwt = false`): la despierta la base con `pg_net` apenas nace un aviso y cada minuto (`pg_cron`, solo si hay algo pendiente), sin ninguna clave interna que cargar a mano. No recibe datos ni devuelve datos de personas: pide el lote a `claim_push_batch` (solo `service_role`), que lo marca como enviado, y lo reparte; llamarla de más solo repasa una cola vacía. Borra las suscripciones que el servicio de push rechaza como vencidas (404 / 410). `push_config` (una fila: la URL de la función) la completa `scripts/configure-push.sh` en cada Deploy.

**Secret de la Edge Function `delete-account`:** `RESEND_API_KEY`: una clave de Resend propia, solo para esta función (con permiso de envío y dominio `gumi.ar`), distinta de la del SMTP de Auth; se puede revocar sin tocar los mails de ingreso. Manda por mail la constancia con el número de trámite de la baja (Botón de baja y de arrepentimiento, Disp. 954/2025) con la API HTTP de Resend (`POST https://api.resend.com/emails`, remitente `no-responder@gumi.ar`). Como la de Geoapify, no pasa por el Deploy: se carga a mano en cada proyecto de Supabase (dev y producción) en Edge Functions → Secrets, o con `supabase secrets set RESEND_API_KEY=… --project-ref <ref>`. Sin ella la cuenta igual se elimina y la pantalla muestra el número, pero avisa que no se pudo mandar el mail y la función lo deja en el log (`RESEND_API_KEY missing`). Los pedidos quedan en la tabla `account_deletion_request` (número, origen, estado, si salió el mail; sin datos de la persona), que se lee desde el panel de Supabase para responder reclamos.

**Prueba real en dev (job `smoke`):** al final del Deploy de `dev` (después de publicar las Edge Functions) `scripts/smoke-dev.sh` llama de verdad a lo desplegado: `business-map` de `gumi` → 200 e imagen, un slug inexistente → 404 `not_found`, y la vista previa (`POST` con coordenadas) → 401 sin sesión y 200 e imagen con la de `profe@gumi.test`; `geocode-address` con sesión de `profe@gumi.test` ("Corrientes 1234") → sugerencias con coordenadas y sin sesión → 401; `send-push` (`POST` sin datos) → 200 con `sent` (prueba que los secrets VAPID están cargados y bien formados y que la service role puede pedir el lote; si había avisos pendientes de alguien con push activado, también los manda), más los chequeos de Geoapify, VAPID y Resend de abajo ("Qué prueba cada clave"), los mismos que producción; `copy-google-avatar` y `delete-account` sin sesión → 401 (con sesión escribirían: nunca se llaman así). Corre después del job de la contraseña de las cuentas de prueba y usa secrets y variables que el Environment `development` ya tiene (tabla de arriba): nada nuevo que cargar. `SMOKE_BUSINESS_SLUG` y `SMOKE_TEST_EMAIL` cambian el comercio y la cuenta; `SMOKE_SUPABASE_URL` lo apunta a otra URL (`scripts/smoke-dev.test.js` lo corre contra un Supabase falso para ver que se ponga en rojo). Si falla, el Deploy queda en rojo pero la web igual se publica. Toda Edge Function nueva suma su chequeo ahí, sin llamar con sesión a nada que escriba.

### Qué prueba cada clave (las que fallan sin dejar nada en rojo)

Una clave mala no suele romper el Deploy: se nota cuando alguien intenta usar la función (carta DbbAKAvc; el login con código de gumi.ar no andaba porque Resend rechazaba la clave SMTP). Por eso cada una se prueba de verdad en el Deploy y todos los días (`daily-keys.yml`, 08:00 AR, también a mano desde Actions → "Claves de producción (diario)" → Run workflow). Un rojo es el aviso. `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD` y `CLOUDFLARE_API_TOKEN` no hacen falta acá: si están mal, el Deploy ya falla.

| Clave | Qué se prueba | Si falla |
|---|---|---|
| Secret de Google (`SUPABASE_AUTH_EXTERNAL_GOOGLE_*`) | Job de Auth, antes de `config push`: pide un token a Google con un código inventado y el `redirect_uri` real de Auth. `invalid_grant` = el cliente pasó, la clave sirve. `invalid_client` = ID o secret mal: rojo. `redirect_uri_mismatch` = rojo, pero el mensaje dice que no es la clave. Si `EXPO_PUBLIC_GOOGLE_AUTH_ENABLED` no es `true` se saltea | Revisar ID y secret en Google Cloud y cargarlos en GitHub (Environment del entorno); ver `docs/AUTH.md` |
| `GEOAPIFY_API_KEY` (secret de `business-map`) | `business-map?check=<n>` dibuja uno de ~100 lugares públicos fijos (`supabase/functions/business-map/smokePlaces.ts`: plazas, estaciones, museos; nunca datos de un comercio). Cada corrida toca uno al azar y el log dice cuál (`lugar n.º 37 (Plaza …)`). Si falla reintenta con otro: si el segundo anda es un `warning` sobre ese lugar; si fallan los dos, rojo (la clave o el servicio). Para repetir una falla: `SMOKE_PLACE=<n>` | Cargar una clave nueva en Supabase → Edge Functions → Secrets. El modo `?check` solo acepta un número (no coordenadas), tiene tope de 10 por hora y por worker y no se cachea, así que no sirve de servicio de mapas gratis |
| VAPID (`VAPID_*` de `send-push` y `EXPO_PUBLIC_VAPID_PUBLIC_KEY` de la web) | `send-push` responde 200 con `sent` (arranca con sus secrets) y, con `{"check":"vapid"}`, devuelve su clave pública (sin tocar la cola), que se compara con la variable que usa la web. Distintas = rojo (las suscripciones nuevas nunca recibirían nada). Sin la variable: `warning` | Poner la misma clave pública en la variable de GitHub y en el secret `VAPID_PUBLIC_KEY`; si se cambia el par, la gente tiene que volver a activar los avisos |
| `RESEND_API_KEY` de `delete-account` (otra clave que la del SMTP) | `delete-account` con `{"check":"resend"}` (sin sesión, antes de tocar ninguna cuenta; por eso `delete-account` tiene `verify_jwt: false` en `supabase/config.jsonc`: para todo lo demás la función valida el token ella misma y responde 401 sin sesión) le pide a Resend un mail sin campos: 422 = la clave autentica y no se mandó nada; 401/403 = clave rechazada. Tope de 5 por hora y por worker; nunca devuelve la clave | Crear una clave nueva en Resend y cargarla con `supabase secrets set RESEND_API_KEY=… --project-ref <ref>` |
| `RESEND_API_KEY` del SMTP de Auth | Ya estaba en el job de Auth (login SMTP antes del push, y después que Auth quedó con esa clave); el diario repite las dos | Ver `docs/AUTH.md` |

`scripts/smoke-lib.sh` tiene los chequeos de Geoapify, VAPID y Resend para que dev (`smoke-dev.sh`) y producción (`smoke-prod.sh`) prueben exactamente lo mismo; `scripts/smoke-prod.test.js` los corre contra un Supabase falso.

**Cambio de mail real (mismo job, paso aparte):** `scripts/smoke-email-change.mjs` corre aunque el paso anterior falle. Con alias únicos de la casilla de prueba (`+dev1-<corrida>`, `+dev2-<corrida>`) ingresa por código, pide cambiar al segundo alias, lee el código de 6 dígitos que llega solo al mail nuevo (sin link) por Resend, lo confirma y comprueba que el mail viejo recibe el aviso "[dev] Cambiaron el mail" y no un link. Los mails tienen que estar en la bandeja de entrada (si caen en Spam, falla diciéndolo). Al final borra la cuenta (`delete-account`, única excepción a "sin sesión": es una cuenta creada por el propio chequeo) y manda los mails a la papelera, aunque falle. Si Google bloquea el IMAP desde los runners ("inicio de sesión sospechoso"), falla por autenticación y hay que habilitarlo desde la cuenta de la casilla.

Esta lista se armó cruzando la tabla de permisos de la documentación de Supabase con los endpoints que usa cada comando.
Si un paso falla con "Access denied" o "Missing required permission(s)", el mensaje dice qué falta: sumarlo acá y al token.

## Sentry (reporte de errores, región UE)

Un solo proyecto de Sentry en la región UE (`de.sentry.io`, host de ingesta `*.ingest.de.sentry.io`) para dev y producción: se separan por `environment` (`development` / `production`, sale de `EXPO_PUBLIC_ENV`; en local `local`) y cada reporte lleva el commit como `release` (`EXPO_PUBLIC_APP_COMMIT`). Todo se carga a nivel repo, no hace falta pisarlo en el Environment `development`.

| Qué | Tipo | Lo usa |
|---|---|---|
| `EXPO_PUBLIC_SENTRY_DSN` | variable | build de la web (va en el bundle: es público por diseño), CSP (`connect-src` suma su host, `pages-headers.mjs`) y el smoke de dev (manda un evento de prueba) |
| `SENTRY_AUTH_TOKEN` | secret | `sentry-cli sourcemaps upload`, solo en el paso "Source maps a Sentry" de la web |
| `SENTRY_ORG`, `SENTRY_PROJECT` | variables | el mismo paso |

- **Permisos del token** (token de organización): alcanza con subir artifacts de source maps (`org:ci`, que Sentry le da a todo token de organización); no hace falta ningún permiso de lectura de issues ni de miembros. Si la subida falla por permisos, el Deploy avisa con un `warning` ("No se pudieron subir los source maps") y publica igual.
- **Sin datos personales:** `sendDefaultPii: false`, el usuario va solo como id y `beforeSend` (`src/lib/monitoring/scrub.ts`) saca mails, teléfonos, tokens, cookies, cabeceras, query strings y lo que se escribió. Las traces pasan por `scrubTransaction` (spans y nombres sin query string, solo método y estado HTTP). Sin replay ni feedback.
- **Traces:** `tracesSampleRate` 0,05 solo en producción y 0 en dev y local (`src/lib/monitoring/tracesRate.ts`); consume cuota de transacciones del plan de Sentry. No hace falta ningún secret ni permiso nuevo. En la web se suma `browserTracingIntegration` (de `@sentry/browser`, ya instalado como dependencia de Sentry) sin cabeceras `sentry-trace` hacia Supabase.
- **Los mapas no se publican:** el build corre con `--source-maps` y `scripts/sentry-sourcemaps.sh` los sube y los borra de `dist/` (siempre, aunque la subida falle) antes de que Pages los vea. Sentry empareja mapa y código por *debug id* (lo agrega `getSentryExpoConfig` en `metro.config.js`).
- **Smoke de dev:** `scripts/smoke-dev.sh` manda un evento de prueba (ambiente `smoke`, una sola huella: un único issue "ignorar") al DSN y falla si Sentry no lo acepta.
- Si algún día se saca Sentry: borrar el secret y las variables de esta tabla.

## PostHog (analytics de uso, región UE)

Un solo proyecto de PostHog en la nube UE para dev y producción (el plan gratis permite uno): los eventos llevan la propiedad `environment` (`development` / `production`, sale de `EXPO_PUBLIC_ENV`; en local `local`). Las dos variables van a nivel repo, no en el Environment `development`.

| Qué | Tipo | Lo usa |
|---|---|---|
| `EXPO_PUBLIC_POSTHOG_KEY` | variable | build de la web (la clave del proyecto es pública por diseño: va en el bundle) y el smoke de dev |
| `EXPO_PUBLIC_POSTHOG_HOST` | variable (`https://eu.i.posthog.com`) | build de la web, CSP (`connect-src` suma su origen, `pages-headers.mjs`) y el smoke de dev |

- **Sin las variables** (local, CI, o si no se cargaron) PostHog no se inicia y no manda nada; el smoke avisa con un `warning` y sigue.
- **Sin datos personales:** el usuario se identifica solo por id de cuenta; sin cookies (`localStorage`), sin grabación de sesiones, sin autocaptura (no manda lo que se ve ni se escribe), sin encuestas ni scripts remotos, y se sacan los `?query` y `#hash` de las URLs (`src/lib/analytics/events.ts`). Eventos: `$pageview` (cambios de ruta), `signed_in`, `booking_created` (`status`), `booking_cancelled`, `business_created`, `pack_created`.
- **A cargo de quien administra PostHog:** dejar apagada la grabación de sesiones, activar "Discard client IP data" y, en Settings → Project → "Filter out internal and test users", filtrar `environment = development` para que dev no ensucie los números.
- **Smoke de dev:** `scripts/smoke-dev.sh` manda un evento `smoke-dev` (ambiente `smoke`, sin perfil de persona) a `<host>/capture/` y falla si no responde 200.
- En celulares todavía no se mide (falta el SDK de React Native).
- Si algún día se saca PostHog: borrar las dos variables de esta tabla.

## `RESEND_API_KEY`

API key de Resend (con permiso de envío, dominio `gumi.ar` verificado). El job de Auth la pasa como contraseña del SMTP propio (`smtp.resend.com:465`, usuario `resend`, remitente `no-responder@gumi.ar`); sin ella el Deploy falla en vez de dejar Auth sin poder mandar mails. El secret de la Edge Function `delete-account` tiene el mismo nombre pero es otra clave, cargada a mano en cada proyecto de Supabase (ver arriba).

Antes de subirla, el job prueba que Resend la acepta (login SMTP sin mandar mails) y, después del push, que la contraseña SMTP del proyecto es esa clave (lee `GET /v1/projects/<ref>/config/auth` con `SUPABASE_ACCESS_TOKEN`, el mismo permiso de Auth que ya usa `config diff`). Si Resend la rechaza, el job queda en rojo. Para cambiarla hay que ponerla en GitHub **y** en Supabase → Authentication → SMTP: los pasos y cómo reconocer el error en los logs están en `docs/AUTH.md` ("La clave SMTP de Resend").

## `CLOUDFLARE_API_TOKEN`

Token de Cloudflare con permiso de edición de Cloudflare Pages en la cuenta de `CLOUDFLARE_ACCOUNT_ID`. En el job de la web va solo en los pasos "Revisar configuración", "Crear el proyecto de Pages" y "Publicar" (junto con el account id), nunca en el `env:` del job: así no lo ven `npm ci` ni el build, que corren scripts de instalación de las dependencias.

## Dominio

La web se publica en `https://gumi.ar` (registrado en nic.ar). El DNS está en la misma cuenta de Cloudflare que el proyecto de Pages (`CLOUDFLARE_ACCOUNT_ID`): Pages solo conecta el dominio raíz si la zona está en esa cuenta.
En Pages → Custom domains están `gumi.ar` y `www.gumi.ar`; `gumi-3na.pages.dev` sigue respondiendo.
La URL pública sale de la variable `EXPO_PUBLIC_APP_URL` (`https://gumi.ar`): la usan la app (links y QR) y el job de Auth (Site URL y URLs de redirección de Supabase). Para cambiar de dominio: conectarlo en Pages, esperar a que abra, cambiar la variable y correr el Deploy.

## Interruptores de funciones (`app_setting`, filas `feature_*`)

Una función a medio hacer sale apagada a producción y se prende sin Deploy. Hoy: `feature_free_hours` ("Horas libres", hasta que exista reservar un servicio, Servicios 4/5) y `feature_plans` (planes, límites de clientes y packs, prueba premium y "destacado"; Suscripciones 1/4). Aparte está `feature_dev_tools` (botones de prueba, como adelantar el vencimiento de la prueba): nunca se prende en producción. Las migraciones los crean en 0 en **todos** los entornos; local y los tests los prenden en `supabase/seed.sql`, y dev en cada Deploy (`scripts/enable-dev-features.sh`, que nunca corre contra producción). La base los valida (`is_feature_enabled`); la web solo oculta la opción, y si no puede leerlo lo toma como apagado.

Prender en producción (SQL editor del proyecto de producción): `update public.app_setting set int_value = 1 where key = 'feature_free_hours';` (o `feature_plans`). Apagar: el mismo con `0`. Antes de prender `feature_plans`, correr `select public.refresh_active_client_counts();` para que Explorar tenga el conteo al día.

En dev, cada Deploy también carga los comercios de prueba de planes (`scripts/seed-plan-scenarios.sql`, idempotente, vía `enable-dev-features.sh`; en local, `npm run db:seed-plans`): Taller Cercano (27 clientes), Taller Lleno (35), Taller Prueba (prueba en curso) y Taller Vencido (prueba vencida). Usa la misma conexión de la base: no suma secrets ni permisos. Un interruptor nuevo: una migración con `insert … values ('feature_<nombre>', 0)` y su nombre en `useFreeHoursEnabled.ts` (`Feature`).

**Override de `ws` (`package.json`, `overrides.miniflare.ws`):** la última `miniflare` (la trae `wrangler`) fija `ws` en 8.23.1, que tiene alertas altas de DoS (corregidas en 8.23.4). El override la sube a 8.23.4 solo para `miniflare`. Sacarlo cuando `wrangler` traiga una `miniflare` con `ws` >= 8.23.4 (revisar al subir `wrangler`). No suma secrets ni permisos.

**Override de `parse5` (`package.json`, `overrides.parse5`):** `jsdom` 26 (lo trae `jest-environment-jsdom` de `jest-expo`, solo para los tests) usa `parse5` 7, y la alerta alta de DoS (GHSA-wp8c-jm64-5g84) se corrige recién en 8.1.1. El override fuerza 8.1.1; es solo de desarrollo, no llega a la web ni a las Edge Functions. Sacarlo cuando `jest-expo` traiga un `jsdom` >= 27 (que ya pide `parse5` ^8.1.1). No suma secrets ni permisos.
