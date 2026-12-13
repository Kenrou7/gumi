# Login (Supabase Auth)

- **Email con código:** `signInWithOtp` + `verifyOtp` (6 dígitos). Los mails (plantilla en `supabase/templates/otp.html`) se ven en Mailpit: http://127.0.0.1:54324.
- **Perfil y términos:** al primer ingreso se pide el nombre (con Google se toma de su cuenta y no se pregunta) y aceptar términos y privacidad; se guardan en `profile` y `legal_acceptance` (fecha y versión). El teléfono no se pide acá: se pedirá cuando una función lo necesite (por ejemplo, recordatorios por WhatsApp).
- **Rol:** `my_role()` devuelve `profe` si el usuario es dueño o profe de algún comercio, si no `alumno`. Es solo para navegar; los permisos reales viven en RLS.
- **Sesión:** localStorage en web, AsyncStorage en nativo.

## Activar Google

1. En Google Cloud: OAuth Client ID tipo "Web". Redirect URI: `<API_URL>/auth/v1/callback`.
2. Local: exportar `SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID` y `SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET`, poner `auth.external.google.enabled: true` en `supabase/config.jsonc` y reiniciar `supabase start`.
3. App: `EXPO_PUBLIC_GOOGLE_AUTH_ENABLED=true`. Hoy el botón funciona solo en web; en nativo falta el flujo con `expo-web-browser`.

## Cambio de mail: retest cuando se implemente Resend (SMTP propio)

Hoy en prod los mails de Auth salen por el SMTP por defecto de Supabase y con la configuración del dashboard sin replicar, así que el cambio de mail manda **un link a cada mail (viejo y nuevo)** en vez de un código solo al nuevo. Local (`supabase/config.jsonc`) ya está como se espera: `double_confirm_changes: false`, plantilla `email_change.html` con `{{ .Token }}` y notificación `email_changed`.

Al conectar Resend, en el dashboard de Supabase (Auth) y antes de retestear:
1. SMTP: Resend como SMTP custom.
2. Desactivar "Secure email change" (confirmación solo al mail nuevo).
3. Plantilla "Change Email" = `supabase/templates/email_change.html` (usa `{{ .Token }}`).
4. Activar la notificación "Email address changed" con `email_changed_notification.html`.

Retest (cuenta con ingreso por código):
- [ ] Perfil → Cambiar mail → el **mail nuevo** recibe un código de 6 dígitos (sin link); el viejo **no** recibe link de confirmación.
- [ ] Ingresar el código confirma y el Perfil muestra el mail nuevo.
- [ ] El mail viejo recibe el aviso "tu mail fue cambiado" (sin link para confirmar).
- [ ] Mail ya usado por otra cuenta: "No pudimos usar ese mail. Probá con otro."
- [ ] Mail igual al actual, código incorrecto y "Cancelar".
- [ ] Cuenta con Google: se ve el mail sin editar con "Lo maneja tu cuenta de Google".
- [ ] Los mails llegan a bandeja (no a spam) y con remitente propio.
