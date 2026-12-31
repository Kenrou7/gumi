// Runs scripts/smoke-dev.sh against a fake Supabase on localhost: the real dev run only happens in
// the Deploy, so this checks that the script turns red on every kind of wrong answer.
const http = require('node:http');
const path = require('node:path');
const { spawn } = require('node:child_process');

const SCRIPT = path.join(__dirname, 'smoke-dev.sh');
const PASSWORD = 'pw-de-prueba';
const TOKEN = 'token-de-prueba';

const { VAPID_PUBLIC_KEY, handleKeyRoutes, json } = require('./smoke-fake.cjs');

// Answers like dev when everything is fine; `broken` swaps one route for a wrong answer.
function fakeSupabase(broken = {}, keyState = { failedChecks: 0, places: [] }) {
  return http.createServer((req, res) => {
    let raw = '';
    req.on('data', (chunk) => (raw += chunk));
    req.on('end', () => {
      const url = new URL(req.url, 'http://localhost');
      const route = url.pathname.replace('/functions/v1/', '');
      if (broken[route]) return broken[route](res, url, req);
      const signedIn = req.headers.authorization === `Bearer ${TOKEN}`;
      if (handleKeyRoutes({ route, url, req, raw, res }, keyState)) return;
      if (url.pathname === '/gumi') {
        res.writeHead(200, { 'Content-Type': 'text/html' });
        return res.end(
          '<html><head><meta property="og:title" content="Estudio Gumi · Gumi"/></head></html>',
        );
      }
      if (url.pathname === '/auth/v1/token') {
        return JSON.parse(raw).password === PASSWORD
          ? json(res, 200, { access_token: TOKEN })
          : json(res, 400, { error: 'invalid_grant' });
      }
      if (url.pathname === '/api/7/envelope/') {
        const authorized = (req.headers['x-sentry-auth'] ?? '').includes('sentry_key=clave');
        return authorized && raw.includes('"environment":"smoke"')
          ? json(res, 200, { id: 'abc' })
          : json(res, 403, { detail: 'Invalid DSN' });
      }
      if (url.pathname === '/capture/') {
        const event = JSON.parse(raw);
        return event.api_key === 'phc_clave' && event.properties.environment === 'smoke'
          ? json(res, 200, { status: 'Ok' })
          : json(res, 401, { type: 'authentication_error' });
      }
      if (route === 'business-map' && req.method === 'POST') {
        if (!signedIn) return json(res, 401, { error: 'not_authenticated' });
        res.writeHead(200, { 'Content-Type': 'image/png' });
        return res.end(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
      }
      if (route === 'business-map') {
        if (url.searchParams.get('slug') !== 'gumi') return json(res, 404, { error: 'not_found' });
        res.writeHead(200, { 'Content-Type': 'image/png' });
        return res.end(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
      }
      if (route === 'geocode-address' && signedIn) {
        return json(res, 200, { suggestions: [{ latitude: -34.60372, longitude: -58.38159 }] });
      }
      return json(res, 401, { error: 'not_authenticated' });
    });
  });
}

async function runSmoke(broken, env = {}) {
  const server = fakeSupabase(broken);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  try {
    return await new Promise((resolve) => {
      const child = spawn('bash', [SCRIPT], {
        env: {
          PATH: process.env.PATH,
          SMOKE_SUPABASE_URL: `http://127.0.0.1:${port}`,
          SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
          SEED_TEST_PASSWORD: PASSWORD,
          // The web of dev is served by the same fake.
          APP_URL: `http://127.0.0.1:${port}`,
          // Sentry's envelope endpoint is served by the same fake.
          SENTRY_DSN: `http://clave@127.0.0.1:${port}/7`,
          // PostHog's capture endpoint too.
          POSTHOG_KEY: 'phc_clave',
          POSTHOG_HOST: `http://127.0.0.1:${port}`,
          // The key checks shared with production: the web uses the function's VAPID key, and the
          // random place is fixed by a seed.
          EXPO_PUBLIC_VAPID_PUBLIC_KEY: VAPID_PUBLIC_KEY,
          SMOKE_SEED: '7',
          ...env,
        },
      });
      let output = '';
      child.stdout.on('data', (chunk) => (output += chunk));
      child.stderr.on('data', (chunk) => (output += chunk));
      child.on('close', (code) => resolve({ code, output }));
    });
  } finally {
    server.close();
  }
}

describe('smoke-dev.sh', () => {
  it('passes when every function answers as expected', async () => {
    const { code, output } = await runSmoke();
    expect(output).not.toContain('::error::');
    expect(output).toContain('ok   geocode-address (con sesión de profe@gumi.test): 200');
    expect(code).toBe(0);
  });

  it('runs the same key checks as production (Geoapify, VAPID, Resend)', async () => {
    const { code, output } = await runSmoke();
    expect(output).toContain('ok   geoapify (business-map?check): lugar n.º');
    expect(output).toContain('ok   vapid: la web y send-push usan la misma clave pública');
    expect(output).toContain('ok   delete-account (clave de Resend): 200');
    expect(code).toBe(0);
  });

  it('fails when the web VAPID key is not the function one', async () => {
    const { code, output } = await runSmoke({}, { EXPO_PUBLIC_VAPID_PUBLIC_KEY: 'BOtraClave' });
    expect(output).toContain('::error::vapid: la clave pública de la web');
    expect(code).not.toBe(0);
  });

  it.each([
    [
      'the map answers 500',
      { 'business-map': (res) => json(res, 500, { error: 'misconfigured' }) },
    ],
    [
      'the business link still shows the generic preview',
      {
        '/gumi': (res) => {
          res.writeHead(200, { 'Content-Type': 'text/html' });
          res.end('<html><head><meta property="og:title" content="Gumi"/></head></html>');
        },
      },
    ],
    [
      'an unknown slug is not a not_found error',
      { 'business-map': (res) => json(res, 404, { error: 'other' }) },
    ],
    [
      'the map preview lets anyone in',
      {
        'business-map': (res, url, req) => {
          // Everything as usual except the POST, which answers an image even without a session.
          if (req.method !== 'POST' && url.searchParams.get('slug') !== 'gumi') {
            return json(res, 404, { error: 'not_found' });
          }
          res.writeHead(200, { 'Content-Type': 'image/png' });
          return res.end('x');
        },
      },
    ],
    [
      'the geocoder finds nothing',
      { 'geocode-address': (res) => json(res, 200, { suggestions: [] }) },
    ],
    [
      'a function lets anyone in',
      { 'delete-account': (res) => json(res, 400, { error: 'confirmation_required' }) },
    ],
    ['a function is not deployed', { 'copy-google-avatar': (res) => json(res, 404, {}) }],
    [
      'send-push has no VAPID keys',
      { 'send-push': (res) => json(res, 500, { error: 'misconfigured' }) },
    ],
    ['send-push is not deployed', { 'send-push': (res) => json(res, 404, {}) }],
    [
      'Sentry rejects the test event',
      { '/api/7/envelope/': (res) => json(res, 403, { detail: 'Invalid DSN' }) },
    ],
  ])('fails when %s', async (_reason, broken) => {
    const { code, output } = await runSmoke(broken);
    expect(output).toContain('::error::');
    expect(code).not.toBe(0);
  });

  it('fails when the test account cannot sign in, without printing the password', async () => {
    const { code, output } = await runSmoke({}, { SEED_TEST_PASSWORD: 'otra' });
    expect(output).toContain('::error::login de profe@gumi.test');
    expect(output).not.toContain('otra');
    expect(code).not.toBe(0);
  });

  it('sends the test event to Sentry and fails when the DSN is wrong', async () => {
    const ok = await runSmoke();
    expect(ok.output).toContain('ok   sentry');
    const wrongKey = await runSmoke({}, { SENTRY_DSN: 'http://otra@127.0.0.1:9/7' });
    expect(wrongKey.output).toContain('::error::sentry');
    expect(wrongKey.code).not.toBe(0);
    const malformed = await runSmoke({}, { SENTRY_DSN: 'no-es-un-dsn' });
    expect(malformed.output).toContain('::error::sentry: el DSN no tiene la forma');
    expect(malformed.code).not.toBe(0);
  });

  it('sends the test event to PostHog, fails on a wrong key and skips with a warning when unset', async () => {
    const ok = await runSmoke();
    expect(ok.output).toContain('ok   posthog');
    const wrongKey = await runSmoke({}, { POSTHOG_KEY: 'phc_otra' });
    expect(wrongKey.output).toContain('::error::posthog');
    expect(wrongKey.code).not.toBe(0);
    const unset = await runSmoke({}, { POSTHOG_KEY: '', POSTHOG_HOST: '' });
    expect(unset.output).toContain('::warning::posthog');
    expect(unset.code).toBe(0);
  });

  it('fails at once when a required variable is missing', async () => {
    const { code, output } = await runSmoke({}, { SEED_TEST_PASSWORD: '' });
    expect(output).toContain('Falta SEED_TEST_PASSWORD');
    expect(code).not.toBe(0);
  });
});
