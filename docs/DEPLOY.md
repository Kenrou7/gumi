# Deploy: qué usa cada paso y qué permisos necesita

El workflow [Deploy](../.github/workflows/deploy.yml) corre después del CI en verde de un **push** a `main` de este repo, o a mano (`workflow_dispatch`) desde `main`.
Cada job lo vuelve a chequear: el CI de un PR (aunque la rama se llame `main`) o de un fork nunca dispara el Deploy, porque correría su código con estos secrets.
Esta tabla es la fuente de verdad de los secrets y variables de GitHub y de los permisos de cada token.
Si una carta suma, cambia o deja de usar un secret, variable o comando que necesita permisos, se actualiza acá en la misma carta (ver la regla en `CLAUDE.md`).

## Pasos

| Paso (job) | Comando | Secrets / variables |
|---|---|---|
| Migraciones de Supabase | `supabase db push --db-url …` | `SUPABASE_DB_PASSWORD`, `SUPABASE_PROJECT_REF`, var `SUPABASE_POOLER_HOST` |
| Edge Functions de Supabase | `supabase functions deploy --use-api` | `SUPABASE_ACCESS_TOKEN`, `SUPABASE_PROJECT_REF` |
| Configuración de Auth de Supabase | `supabase config diff` y `supabase config push` (sube lo que declara `supabase/config.jsonc`: api, db, storage, auth) | `SUPABASE_ACCESS_TOKEN`, `SUPABASE_PROJECT_REF`, `SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID`, `SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET`, `RESEND_API_KEY` (contraseña del SMTP de Resend), var `EXPO_PUBLIC_APP_URL` |
| Web en Cloudflare Pages | build + `wrangler pages deploy` | `CLOUDFLARE_API_TOKEN`, vars `CLOUDFLARE_ACCOUNT_ID`, `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `EXPO_PUBLIC_APP_URL`, `EXPO_PUBLIC_GOOGLE_AUTH_ENABLED` |

`db push` usa la contraseña de la base: no depende de los permisos del token.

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

Esta lista se armó cruzando la tabla de permisos de la documentación de Supabase con los endpoints que usa cada comando.
Si un paso falla con "Access denied" o "Missing required permission(s)", el mensaje dice qué falta: sumarlo acá y al token.

## `RESEND_API_KEY`

API key de Resend (con permiso de envío, dominio `gumi.ar` verificado). El job de Auth la pasa como contraseña del SMTP propio (`smtp.resend.com:465`, usuario `resend`, remitente `no-responder@gumi.ar`); sin ella el Deploy falla en vez de dejar Auth sin poder mandar mails.

## `CLOUDFLARE_API_TOKEN`

Token de Cloudflare con permiso de edición de Cloudflare Pages en la cuenta de `CLOUDFLARE_ACCOUNT_ID`.

## Dominio

La web se publica en `https://gumi.ar` (registrado en nic.ar). El DNS está en la misma cuenta de Cloudflare que el proyecto de Pages (`CLOUDFLARE_ACCOUNT_ID`): Pages solo conecta el dominio raíz si la zona está en esa cuenta.
En Pages → Custom domains están `gumi.ar` y `www.gumi.ar`; `gumi-3na.pages.dev` sigue respondiendo.
La URL pública sale de la variable `EXPO_PUBLIC_APP_URL` (`https://gumi.ar`): la usan la app (links y QR) y el job de Auth (Site URL y URLs de redirección de Supabase). Para cambiar de dominio: conectarlo en Pages, esperar a que abra, cambiar la variable y correr el Deploy.
