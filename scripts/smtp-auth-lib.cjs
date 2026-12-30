// Pure helpers of scripts/check-smtp-auth.mjs (kept apart so jest can test them).
// Checks that the Resend API key used as Auth's SMTP password logs in, without sending mail:
// Supabase Auth only finds out when a person asks for a code (tDP5oZt8: production answered
// 500 with "535 Authentication credentials invalid" and the Deploy was green).

const { createHmac } = require('crypto');

/**
 * Reads SMTP replies from a socket. A reply can span several lines ("250-..." then "250 ...");
 * it is complete on the line whose 4th char is a space.
 */
function replyReader(socket) {
  let buffer = '';
  let waiting = null;
  let failure = null;

  const flush = () => {
    if (!waiting) return;
    if (failure) {
      const { reject } = waiting;
      waiting = null;
      reject(failure);
      return;
    }
    const lines = buffer.split('\r\n');
    const last = lines.findIndex((line) => /^\d{3}( |$)/.test(line));
    if (last === -1) return;
    buffer = lines.slice(last + 1).join('\r\n');
    const { resolve } = waiting;
    waiting = null;
    resolve({ code: Number(lines[last].slice(0, 3)), text: lines.slice(0, last + 1).join('\n') });
  };

  socket.setEncoding('utf8');
  socket.on('data', (chunk) => {
    buffer += chunk;
    flush();
  });
  const fail = (error) => {
    failure = failure ?? error;
    flush();
  };
  socket.on('error', fail);
  socket.on('close', () => fail(new Error('el servidor cerró la conexión')));

  return () =>
    new Promise((resolve, reject) => {
      waiting = { resolve, reject };
      flush();
    });
}

/** `AUTH PLAIN` argument: base64 of "\0user\0pass". */
function plainCredentials(user, pass) {
  return Buffer.from(`\0${user}\0${pass}`, 'utf8').toString('base64');
}

/**
 * Logs in to an already connected SMTP socket (TLS on 465) and quits without sending mail.
 * Resolves to { ok: true } on 235, or { ok: false, reason } with a message that never includes
 * the password. Rejects only on network errors or timeout.
 */
async function smtpLogin(socket, { user, pass, timeoutMs = 15000 }) {
  const timer = setTimeout(
    () => socket.destroy(new Error(`sin respuesta del servidor SMTP en ${timeoutMs} ms`)),
    timeoutMs,
  );
  const next = replyReader(socket);
  const send = (line) => socket.write(`${line}\r\n`);
  try {
    const greeting = await next();
    if (greeting.code !== 220) return { ok: false, reason: `saludo inesperado: ${greeting.text}` };
    send('EHLO gumi-deploy');
    const ehlo = await next();
    if (ehlo.code !== 250) return { ok: false, reason: `EHLO rechazado: ${ehlo.text}` };
    send(`AUTH PLAIN ${plainCredentials(user, pass)}`);
    const auth = await next();
    send('QUIT');
    // The login already has its answer: a server that drops the connection on QUIT is fine.
    await next().catch(() => null);
    if (auth.code === 235) return { ok: true };
    return { ok: false, reason: auth.text };
  } finally {
    clearTimeout(timer);
    socket.end();
  }
}

/**
 * Digest Supabase's Management API reports as `smtp_pass`: HMAC-SHA256 keyed by the project ref
 * (same rule `supabase config push` uses to decide whether to send the password).
 */
function smtpPassDigest(projectRef, pass) {
  return createHmac('sha256', projectRef).update(pass).digest('hex');
}

module.exports = { smtpLogin, smtpPassDigest, plainCredentials };
