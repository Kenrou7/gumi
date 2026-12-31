# Login (Supabase Auth)

- **Email con código:** `signInWithOtp` + `verifyOtp` (6 dígitos). Los mails (plantilla en `supabase/templates/otp.html`) se ven en Mailpit: http://127.0.0.1:54324.
- **Perfil y términos:** al primer ingreso se pide el nombre (con Google se toma de su cuenta y no se pregunta) y aceptar términos y privacidad; se guardan en `profile` y `legal_acceptance` (fecha y versión). El teléfono no se pide acá: se pedirá cuando una función lo necesite (por ejemplo, recordatorios por WhatsApp).
- **Rol:** `my_role()` devuelve `profe` si el usuario es dueño o profe de algún comercio, si no `alumno`. Es solo para navegar; los permisos reales viven en RLS.
- **Sesión:** localStorage en web, AsyncStorage en nativo.

## Activar Google

1. En Google Cloud: OAuth Client ID tipo "Web". Redirect URI: `<API_URL>/auth/v1/callback`.
2. Local: exportar `SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID` y `SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET`, poner `auth.external.google.enabled: true` en `supabase/config.jsonc` y reiniciar `supabase start`.
3. App: `EXPO_PUBLIC_GOOGLE_AUTH_ENABLED=true`. Hoy el botón funciona solo en web; en nativo falta el flujo con `expo-web-browser`.

## Cambio de mail: retest con Resend (SMTP propio)

En producción los mails de Auth salen por Resend (`no-responder@gumi.ar`), sincronizado por el Deploy (ver abajo). La confirmación solo al mail nuevo (`double_confirm_changes: false`), la plantilla `email_change.html` con `{{ .Token }}` y la notificación `email_changed` también se sincronizan solas.

El retest va en dev.gumi.ar y es automático: el Deploy de `dev` corre `scripts/smoke-email-change.mjs` (ver DEPLOY.md: código al mail nuevo sin link, aviso al viejo, bandeja de entrada y remitente) y el e2e local con Mailpit (`e2e/email-change.spec.ts`) cubre los casos de pantalla. El checklist queda como guía de lo que se cubre:
- [ ] Perfil → Cambiar mail → el **mail nuevo** recibe un código de 6 dígitos (sin link); el viejo **no** recibe link de confirmación.
- [ ] Ingresar el código confirma y el Perfil muestra el mail nuevo.
- [ ] El mail viejo recibe el aviso "tu mail fue cambiado" (sin link para confirmar).
- [ ] Mail ya usado por otra cuenta: "No pudimos usar ese mail. Probá con otro."
- [ ] Mail igual al actual, código incorrecto y "Cancelar".
- [ ] Cuenta con Google: se ve el mail sin editar con "Lo maneja tu cuenta de Google".
- [ ] Los mails llegan a bandeja (no a spam) y con remitente propio.

## Configuración de Auth en producción

El workflow Deploy (job "Configuración de Auth de Supabase", después de las migraciones y antes de publicar la web) corre `supabase config diff` (se ve en el log) y `supabase config push --remote=<ref del proyecto de prod>`.

- **Se sincroniza solo:** todo lo que `supabase/config.jsonc` declara en `auth`: plantillas de mail con código, avisos de cambio de mail y contraseña, confirmación del cambio de mail (solo al mail nuevo + aviso al viejo), largo y vencimiento del código, Google.
- **Distinto en prod:** el bloque `remotes.production` pisa `site_url` y `additional_redirect_urls` con `EXPO_PUBLIC_APP_URL` (variable del repo) más `https://gumi-3na.pages.dev/**` mientras dure el pase a gumi.ar; nunca se sube localhost.
- **SMTP propio (Resend):** en prod y en dev (`remotes.development` lo usa también, como "Gumi (dev)" y con asuntos "[dev] …"), nunca en local. Los datos de prod (`remotes.production.auth.email.smtp`: `smtp.resend.com:465`, usuario `resend`, contraseña `RESEND_API_KEY`, remitente "Gumi" `no-responder@gumi.ar`). Sin SMTP propio, Supabase en plan gratis rechaza las plantillas. Con SMTP propio vale `auth.rate_limit.email_sent`: en prod 30 mails/h (local, 2). Local sigue con Mailpit. El Deploy falla si falta esa variable o no es https. También deja en prod lo que local afloja para probar rápido: confirmación de mail obligatoria (`enable_confirmations: true`; sin ella cualquiera abre una cuenta con contraseña y un mail ajeno), un mail por minuto (`max_frequency: 1m`), TOTP y confirmación de SMS prendidos, y vector buckets apagado. El ingreso con código anda igual con la confirmación prendida (el e2e pasa así).
- **Nunca se toca:** el tamaño del pooler (`db.pooler.default_pool_size` / `max_client_conn`) no se declara en `config.jsonc`: son valores de la instancia de prod.
- **Google:** si `EXPO_PUBLIC_GOOGLE_AUTH_ENABLED=true`, hacen falta los secretos `SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID` y `SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET` en GitHub; sin ellos el Deploy falla (subir el archivo sin credenciales las borraría en prod).
- **No se sincroniza:** lo que `config.jsonc` no declara queda como esté en el dashboard.
- **Secretos necesarios:** `SUPABASE_ACCESS_TOKEN` y `RESEND_API_KEY` (sin este el Deploy falla: subir sin contraseña dejaría Auth sin mandar mails).
- **Cambiar algo de Auth:** editar `config.jsonc`, no el dashboard: el próximo Deploy lo pisa.

## La clave SMTP de Resend

- **Antes de sincronizar**, el job prueba que `RESEND_API_KEY` entra a `smtp.resend.com:465` (login SMTP, sin mandar mails: `node scripts/check-smtp-auth.mjs login`). Si Resend la rechaza, el job queda en rojo con "Resend rechaza RESEND_API_KEY como clave SMTP" y no sube nada.
- **Después**, revisa que la contraseña SMTP del proyecto sea esa misma clave (`… remote`): la Management API devuelve `smtp_pass` como HMAC-SHA256 con el ref del proyecto, el mismo que usa `config push` (CLI 3.5.0) para decidir si la manda. `config diff` dice que no la compara, pero `push` sí la sube cuando cambió, aunque sea lo único (y dice "up to date" si es la misma).
- **Cambiar la clave** (vencida, revocada o rechazada), en los dos lugares:
  1. Resend → API Keys: crear una clave con permiso de envío y dominio `gumi.ar`, una por entorno (no reusar la de dev ni la de `delete-account`).
  2. GitHub → Settings → Secrets and variables → Actions: `RESEND_API_KEY` del repo (producción) o del Environment `development` (dev).
  3. Supabase → proyecto → Authentication → SMTP: pegarla como contraseña. Con esto vuelve a andar al instante; el próximo Deploy igual la subiría desde GitHub.
- **Cómo se ve el error:** en la app, al pedir el código aparece un error y el mail no sale. En los logs de Auth, `POST /auth/v1/otp` con 500 y `535 "Authentication credentials invalid"`: `supabase logs --remote=<ref> --service auth --since 24h --level error` (los logs tienen mails de personas: no pegarlos en cartas ni issues).
