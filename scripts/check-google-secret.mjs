// Auth job of the Deploy (and the daily keys run): checks that the Google OAuth client id and
// secret are accepted by Google, before `config push` uploads them. A wrong secret only shows up
// when someone taps "Entrar con Google". Never prints the secret. See docs/AUTH.md.
//
// Variables: GOOGLE_AUTH_ENABLED ("true" to run), SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID,
// SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET, SUPABASE_PROJECT_REF (the redirect URI is this project's
// Auth callback), GOOGLE_TOKEN_URL (only for tests).
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { classifyGoogleAnswer, tokenRequestBody } = require('./google-secret-lib.cjs');

const TOKEN_URL = process.env.GOOGLE_TOKEN_URL ?? 'https://oauth2.googleapis.com/token';

function fail(message) {
  console.error(`::error::${message}`);
  process.exit(1);
}

function requireEnv(name) {
  const value = process.env[name];
  if (!value) fail(`Falta ${name}.`);
  return value;
}

if (process.env.GOOGLE_AUTH_ENABLED !== 'true') {
  console.log(
    'Google está apagado en este entorno (EXPO_PUBLIC_GOOGLE_AUTH_ENABLED): no se prueba.',
  );
  process.exit(0);
}

const clientId = requireEnv('SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID');
const clientSecret = requireEnv('SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET');
const ref = requireEnv('SUPABASE_PROJECT_REF');
const redirectUri = `https://${ref}.supabase.co/auth/v1/callback`;

let body;
try {
  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: tokenRequestBody({ clientId, clientSecret, redirectUri }),
    signal: AbortSignal.timeout(30_000),
  });
  body = await response.json().catch(() => null);
} catch (cause) {
  fail(`No pude hablar con Google para probar el secret (${cause.message}).`);
}

const { state, error } = classifyGoogleAnswer(body);
const HOW_TO_FIX =
  'Revisá el ID de cliente y el secret en Google Cloud (APIs y servicios → Credenciales) y ' +
  'cargalos en SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID y SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET de ' +
  'GitHub (Environment de este entorno). Ver docs/AUTH.md.';

if (state === 'bad_client') {
  fail(
    `Google rechaza el cliente OAuth (${error}): el ID o el secret están mal o se revocaron. ${HOW_TO_FIX}`,
  );
}
if (state === 'redirect_mismatch') {
  fail(
    `Google no acepta ${redirectUri} como URI de redirección (${error}). No es la clave: agregala ` +
      'en las "URI de redirección autorizadas" del cliente OAuth. Ver docs/AUTH.md.',
  );
}
if (state === 'unexpected') {
  fail(
    `Google respondió algo que no esperaba (${error || 'sin error'}): no se pudo probar el secret.`,
  );
}
console.log('Google acepta el ID y el secret del cliente OAuth (sin iniciar ninguna sesión).');
