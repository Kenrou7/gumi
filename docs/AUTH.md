# Login (Supabase Auth)

- **Email con código:** `signInWithOtp` + `verifyOtp` (6 dígitos). Los mails (plantilla en `supabase/templates/otp.html`) se ven en Mailpit: http://127.0.0.1:54324.
- **Perfil y términos:** al primer ingreso se pide el nombre (con Google se toma de su cuenta y no se pregunta) y aceptar términos y privacidad; se guardan en `profile` y `legal_acceptance` (fecha y versión). El teléfono no se pide acá: se pedirá cuando una función lo necesite (por ejemplo, recordatorios por WhatsApp).
- **Rol:** `my_role()` devuelve `profe` si el usuario es dueño o profe de algún comercio, si no `alumno`. Es solo para navegar; los permisos reales viven en RLS.
- **Sesión:** localStorage en web, AsyncStorage en nativo.

## Activar Google

1. En Google Cloud: OAuth Client ID tipo "Web". Redirect URI: `<API_URL>/auth/v1/callback`.
2. Local: exportar `SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID` y `SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET`, poner `auth.external.google.enabled: true` en `supabase/config.jsonc` y reiniciar `supabase start`.
3. App: `EXPO_PUBLIC_GOOGLE_AUTH_ENABLED=true`. Hoy el botón funciona solo en web; en nativo falta el flujo con `expo-web-browser`.
