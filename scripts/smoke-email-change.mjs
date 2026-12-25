// Prueba real del cambio de mail en dev (con Resend, sin Mailpit): entra por código con un alias
// de una casilla de prueba, pide cambiar a otro alias, lee el código de 6 dígitos que llega solo al
// mail nuevo y comprueba que el viejo recibe el aviso y no un link. Después borra la cuenta y los
// mails, aunque algo falle. Corre en el job de smoke del Deploy de dev (docs/DEPLOY.md).
//
// Variables (todas obligatorias: si falta una, falla en vez de saltearse):
//   SUPABASE_PROJECT_REF (o SMOKE_SUPABASE_URL), SUPABASE_PUBLISHABLE_KEY
//   TEST_INBOX_USER          casilla Gmail de prueba (variable; el repo es público)
//   TEST_INBOX_APP_PASSWORD  contraseña de aplicación de Google para IMAP (secret)
//   GITHUB_RUN_ID            (opcional) hace únicos los alias; si falta se usa la hora
import { ImapFlow } from 'imapflow';
import { createRequire } from 'node:module';

const { aliasOf, sixDigitCode, hasLink, textPartOf } = createRequire(import.meta.url)(
  './smoke-mail-lib.cjs',
);

const MAIL_TIMEOUT_MS = 90_000;
const POLL_MS = 3_000;

function need(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Falta ${name}`);
  return value;
}

const supabaseUrl = process.env.SMOKE_SUPABASE_URL
  ? process.env.SMOKE_SUPABASE_URL.replace(/\/$/, '')
  : `https://${need('SUPABASE_PROJECT_REF')}.supabase.co`;
const publishableKey = need('SUPABASE_PUBLISHABLE_KEY');
const inbox = need('TEST_INBOX_USER');
const appPassword = need('TEST_INBOX_APP_PASSWORD');
// El repo es público y los logs también: ni la contraseña ni la casilla pueden verse.
console.log(`::add-mask::${appPassword}`);
console.log(`::add-mask::${inbox}`);
console.log(`::add-mask::${inbox.split('@')[0]}`);

const run = process.env.GITHUB_RUN_ID ?? String(Date.now());
const oldEmail = aliasOf(inbox, `dev1-${run}`);
const newEmail = aliasOf(inbox, `dev2-${run}`);

async function auth(method, path, body, token) {
  const response = await fetch(`${supabaseUrl}/auth/v1${path}`, {
    method,
    headers: {
      apikey: publishableKey,
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
  const json = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      `${method} ${path}: ${response.status} ${json.msg ?? json.error_description ?? ''}`,
    );
  }
  return json;
}

const imap = new ImapFlow({
  host: 'imap.gmail.com',
  port: 993,
  secure: true,
  auth: { user: inbox, pass: appPassword },
  logger: false,
});

async function readBody(uid) {
  const { bodyStructure } = await imap.fetchOne(
    String(uid),
    { bodyStructure: true },
    { uid: true },
  );
  const part = textPartOf(bodyStructure);
  if (!part) return '';
  const { content } = await imap.download(String(uid), part, { uid: true });
  const chunks = [];
  for await (const chunk of content) chunks.push(chunk);
  return Buffer.concat(chunks).toString('utf8');
}

const RECENT_MAILS = 50;

/**
 * Mails to `to` among the latest ones of the selected mailbox, newest first, with their envelope.
 * Filtered here and not with an IMAP/Gmail search: Gmail's search does not match `+alias` addresses.
 */
async function mailsTo(to) {
  const total = imap.mailbox.exists;
  if (!total) return [];
  const found = [];
  const range = `${Math.max(1, total - RECENT_MAILS + 1)}:*`;
  for await (const message of imap.fetch(range, { uid: true, envelope: true })) {
    const recipients = (message.envelope.to ?? []).map((person) => person.address?.toLowerCase());
    if (recipients.includes(to.toLowerCase())) {
      found.push({ uid: message.uid, envelope: message.envelope });
    }
  }
  return found.sort((a, b) => b.uid - a.uid);
}

/** The newest mail to `to` whose subject contains `subject` in `mailbox`, or null. */
async function findMail(mailbox, to, subject) {
  const lock = await imap.getMailboxLock(mailbox);
  try {
    // El servidor avisa de mails nuevos solo si se le pregunta: sin esto la lista queda vieja.
    await imap.noop();
    // El asunto se filtra acá y no en la búsqueda IMAP: Gmail busca por palabras y se confunde con acentos.
    const match = (await mailsTo(to)).find((mail) =>
      (mail.envelope.subject ?? '').toLowerCase().includes(subject.toLowerCase()),
    );
    if (!match) return null;
    return { text: await readBody(match.uid), from: match.envelope.from?.[0]?.name ?? '' };
  } finally {
    lock.release();
  }
}

/** Latest subjects of a mailbox (no addresses: the log is public), to see where a mail went. */
async function recentSubjects(mailbox) {
  const lock = await imap.getMailboxLock(mailbox);
  try {
    const subjects = [];
    for await (const message of imap.fetch('1:*', { envelope: true })) {
      const to = (message.envelope.to ?? []).map((person) => person.address).join(',');
      subjects.push(`${message.envelope.subject ?? '(sin asunto)'} → ${to}`);
    }
    return subjects.slice(-5);
  } finally {
    lock.release();
  }
}

/** Waits for a mail in the inbox; if it landed in spam, says so instead of just timing out. */
async function waitForMail(to, subject) {
  const deadline = Date.now() + MAIL_TIMEOUT_MS;
  for (;;) {
    const mail = await findMail('INBOX', to, subject);
    if (mail) return mail;
    if (Date.now() > deadline) break;
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  }
  const spam = await findMail('[Gmail]/Spam', to, subject).catch(() => null);
  if (!spam) {
    for (const mailbox of ['INBOX', '[Gmail]/Spam']) {
      const subjects = await recentSubjects(mailbox).catch(() => ['(no se pudo leer)']);
      console.error(`Últimos asuntos en ${mailbox}: ${JSON.stringify(subjects)}`);
    }
  }
  throw new Error(
    spam
      ? `el mail "${subject}" a ${to} cayó en Spam, no en la bandeja de entrada`
      : `no llegó el mail "${subject}" a ${to} en ${MAIL_TIMEOUT_MS / 1000} s`,
  );
}

/** Moves the test mails to the trash (or deletes them when there is no trash folder). */
async function cleanUp(addresses) {
  const trash = (await imap.list()).find((box) => box.specialUse === '\\Trash')?.path;
  const lock = await imap.getMailboxLock('INBOX');
  try {
    for (const to of addresses) {
      const uids = (await mailsTo(to)).map((mail) => mail.uid);
      if (!uids.length) continue;
      if (trash) await imap.messageMove(uids, trash, { uid: true });
      else await imap.messageDelete(uids, { uid: true });
    }
  } finally {
    lock.release();
  }
}

async function deleteAccount(token) {
  const response = await fetch(`${supabaseUrl}/functions/v1/delete-account`, {
    method: 'POST',
    headers: {
      apikey: publishableKey,
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ confirmation: 'ELIMINAR', source: 'perfil' }),
  });
  if (!response.ok) {
    console.error(`::warning::no se pudo borrar la cuenta de prueba (${response.status})`);
  }
}

async function checkEmailChange() {
  console.log(`Corrida ${run}: cambio de mail entre dos alias de la casilla de prueba`);
  let token;
  try {
    await auth('POST', '/otp', { email: oldEmail, create_user: true });
    const login = await waitForMail(oldEmail, 'Tu código para entrar a Gumi');
    const loginCode = sixDigitCode(login.text);
    if (!loginCode) throw new Error('el mail de ingreso no trae un código de 6 dígitos');
    if (!login.from.includes('Gumi')) throw new Error(`remitente inesperado: "${login.from}"`);
    const session = await auth('POST', '/verify', {
      type: 'email',
      email: oldEmail,
      token: loginCode,
    });
    token = session.access_token;
    console.log('ok   ingreso por código a la cuenta de prueba');

    await auth('PUT', '/user', { email: newEmail }, token);
    const change = await waitForMail(newEmail, 'Tu código para cambiar el mail de Gumi');
    const changeCode = sixDigitCode(change.text);
    if (!changeCode) throw new Error('el mail de cambio no trae un código de 6 dígitos');
    if (hasLink(change.text)) {
      throw new Error('el mail de cambio trae un link: tiene que ser solo el código');
    }
    console.log('ok   el mail nuevo recibió un código de 6 dígitos, sin link');

    const confirmed = await auth('POST', '/verify', {
      type: 'email_change',
      email: newEmail,
      token: changeCode,
    });
    token = confirmed.access_token ?? token;
    console.log('ok   el código confirmó el cambio de mail');

    const notice = await waitForMail(oldEmail, 'Cambiaron el mail de tu cuenta de Gumi');
    if (hasLink(notice.text) || sixDigitCode(notice.text)) {
      throw new Error(
        'el aviso al mail viejo trae un link o un código: tiene que ser solo un aviso',
      );
    }
    console.log('ok   el mail viejo recibió el aviso, sin link');
  } finally {
    // La cuenta y los mails se borran aunque el chequeo haya fallado.
    if (token) {
      await deleteAccount(token);
      // La constancia de eliminación llega al mail de la cuenta; se espera para borrarla también.
      await waitForMail(newEmail, 'Eliminamos tu cuenta de Gumi').catch(() => {});
    }
    await cleanUp([oldEmail, newEmail]).catch((cause) =>
      console.error(`::warning::no se pudieron borrar los mails de prueba: ${cause.message}`),
    );
  }
}

try {
  await imap.connect();
  await checkEmailChange();
} catch (cause) {
  console.error(`::error::cambio de mail en dev: ${cause.message}`);
  process.exitCode = 1;
} finally {
  await imap.logout().catch(() => {});
}
