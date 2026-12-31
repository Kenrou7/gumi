// Auth job of the Deploy: checks the SMTP password (Resend API key) of Supabase Auth.
//   node scripts/check-smtp-auth.mjs login   → RESEND_API_KEY logs in to smtp.resend.com:465
//   node scripts/check-smtp-auth.mjs remote  → the project's SMTP password is RESEND_API_KEY
// Never prints the key. See docs/AUTH.md ("La clave SMTP de Resend").
import tls from 'node:tls';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { smtpLogin, smtpPassDigest } = require('./smtp-auth-lib.cjs');

const SMTP_HOST = 'smtp.resend.com';
const SMTP_PORT = 465;
const SMTP_USER = 'resend';
const HOW_TO_FIX =
  'Creá una clave nueva en Resend (API Keys, permiso de envío, dominio gumi.ar) y cargala en ' +
  'RESEND_API_KEY de GitHub (Settings → Secrets and variables → Actions) y en Supabase → ' +
  'Authentication → SMTP. Ver docs/AUTH.md.';

function fail(message) {
  console.error(`::error::${message}`);
  process.exit(1);
}

function requireEnv(name) {
  const value = process.env[name];
  if (!value) fail(`Falta ${name}.`);
  return value;
}

async function checkLogin() {
  const pass = requireEnv('RESEND_API_KEY');
  const socket = tls.connect({ host: SMTP_HOST, port: SMTP_PORT, servername: SMTP_HOST });
  const result = await smtpLogin(socket, { user: SMTP_USER, pass });
  if (!result.ok) {
    fail(`Resend rechaza RESEND_API_KEY como clave SMTP (${result.reason}). ${HOW_TO_FIX}`);
  }
  console.log(`RESEND_API_KEY entra a ${SMTP_HOST}:${SMTP_PORT} (sin mandar mails).`);
}

async function checkRemote() {
  const pass = requireEnv('RESEND_API_KEY');
  const ref = requireEnv('SUPABASE_PROJECT_REF');
  const token = requireEnv('SUPABASE_ACCESS_TOKEN');
  const response = await fetch(`https://api.supabase.com/v1/projects/${ref}/config/auth`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) fail(`No pude leer la configuración de Auth (HTTP ${response.status}).`);
  const config = await response.json();
  if (!config.smtp_host) fail('Auth no tiene SMTP propio configurado.');
  if (config.smtp_pass !== smtpPassDigest(ref, pass)) {
    fail(
      'La clave SMTP de Supabase Auth no es RESEND_API_KEY: config push no la subió. ' +
        'Pegala a mano en Supabase → Authentication → SMTP.',
    );
  }
  console.log('La clave SMTP de Supabase Auth es RESEND_API_KEY.');
}

const modes = { login: checkLogin, remote: checkRemote };
const mode = modes[process.argv[2]];
if (!mode) fail('Uso: node scripts/check-smtp-auth.mjs login|remote');
mode().catch((error) => fail(`No pude revisar la clave SMTP: ${error.message}`));
