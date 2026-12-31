const net = require('net');
const { createHmac } = require('crypto');
const { smtpLogin, smtpPassDigest, plainCredentials } = require('./smtp-auth-lib.cjs');

const GOOD_KEY = 're_good_key';

/** Fake SMTP server (plain TCP) that accepts only GOOD_KEY, like Resend on 465. */
function fakeSmtp({ greeting = '220 smtp.fake ESMTP', silent = false } = {}) {
  const received = [];
  const server = net.createServer((socket) => {
    socket.setEncoding('utf8');
    if (silent) return;
    socket.write(`${greeting}\r\n`);
    let buffer = '';
    socket.on('data', (chunk) => {
      buffer += chunk;
      let end;
      while ((end = buffer.indexOf('\r\n')) !== -1) {
        const line = buffer.slice(0, end);
        buffer = buffer.slice(end + 2);
        received.push(line);
        if (line.startsWith('EHLO'))
          socket.write('250-smtp.fake\r\n250-AUTH PLAIN LOGIN\r\n250 OK\r\n');
        else if (line.startsWith('AUTH PLAIN ')) {
          const ok = line.slice(11) === plainCredentials('resend', GOOD_KEY);
          socket.write(
            ok ? '235 Authentication successful\r\n' : '535 Authentication credentials invalid\r\n',
          );
        } else if (line === 'QUIT') socket.end('221 Bye\r\n');
      }
    });
  });
  return new Promise((resolve) =>
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port, received })),
  );
}

async function loginAgainst(options, pass, timeoutMs) {
  const fake = await fakeSmtp(options);
  try {
    const socket = net.connect(fake.port, '127.0.0.1');
    const result = await smtpLogin(socket, { user: 'resend', pass, timeoutMs });
    return { result, received: fake.received };
  } finally {
    fake.server.close();
  }
}

describe('smtpLogin', () => {
  it('passes with a key the server accepts, and quits without sending mail', async () => {
    const { result, received } = await loginAgainst({}, GOOD_KEY);
    expect(result).toEqual({ ok: true });
    expect(received.some((line) => /^(MAIL|RCPT|DATA)/.test(line))).toBe(false);
    expect(received).toContain('QUIT');
  });

  it('fails with the server reply when the key is rejected, never echoing the key', async () => {
    const { result } = await loginAgainst({}, 're_revoked_key');
    expect(result.ok).toBe(false);
    expect(result.reason).toContain('535');
    expect(result.reason).not.toContain('re_revoked_key');
  });

  it('fails on an unexpected greeting', async () => {
    const { result } = await loginAgainst({ greeting: '554 go away' }, GOOD_KEY);
    expect(result).toEqual({ ok: false, reason: 'saludo inesperado: 554 go away' });
  });

  it('rejects when the server never answers', async () => {
    await expect(loginAgainst({ silent: true }, GOOD_KEY, 100)).rejects.toThrow('sin respuesta');
  });
});

describe('smtpPassDigest', () => {
  it('is the HMAC-SHA256 keyed by the project ref that Supabase reports as smtp_pass', () => {
    const expected = createHmac('sha256', 'projref').update('re_key').digest('hex');
    expect(smtpPassDigest('projref', 're_key')).toBe(expected);
    expect(smtpPassDigest('otherref', 're_key')).not.toBe(expected);
  });
});
