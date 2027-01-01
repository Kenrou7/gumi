// Runs scripts/smoke-prod.sh against a fake Supabase on localhost: the real run only happens in the
// Deploy of main and the daily keys workflow, so this checks that every key check turns the script
// red (or only warns, for a single bad Geoapify place) on each kind of answer.
const http = require('node:http');
const path = require('node:path');
const { spawn } = require('node:child_process');

const { VAPID_PUBLIC_KEY, handleKeyRoutes, json } = require('./smoke-fake.cjs');

const SCRIPT = path.join(__dirname, 'smoke-prod.sh');

// `broken` swaps one route for a wrong answer; `state` drives the Geoapify check.
function fakeSupabase(broken, state) {
  return http.createServer((req, res) => {
    let raw = '';
    req.on('data', (chunk) => (raw += chunk));
    req.on('end', () => {
      const url = new URL(req.url, 'http://localhost');
      const route = url.pathname.replace('/functions/v1/', '');
      if (broken[route]) return broken[route](res, url, req);
      if (handleKeyRoutes({ route, url, req, raw, res }, state)) return;
      return json(res, 401, { error: 'not_authenticated' });
    });
  });
}

async function runSmoke({ broken = {}, failedChecks = 0, env = {} } = {}) {
  const state = { failedChecks, places: [] };
  const server = fakeSupabase(broken, state);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const result = await new Promise((resolve) => {
      const child = spawn('bash', [SCRIPT], {
        env: {
          PATH: process.env.PATH,
          SMOKE_SUPABASE_URL: `http://127.0.0.1:${server.address().port}`,
          SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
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
    return { ...result, places: state.places };
  } finally {
    server.close();
  }
}

describe('smoke-prod.sh', () => {
  it('passes when Geoapify, VAPID and Resend answer as expected, and says which place it drew', async () => {
    const { code, output, places } = await runSmoke();
    expect(output).not.toContain('::error::');
    expect(output).toContain(
      `ok   geoapify (business-map?check): lugar n.º ${places[0]} (Plaza ${places[0]})`,
    );
    expect(output).toContain('ok   vapid:');
    expect(output).toContain('ok   delete-account (clave de Resend): 200');
    expect(places).toHaveLength(1);
    expect(code).toBe(0);
  });

  it('picks the same place for the same seed and a different one for another seed', async () => {
    const a = await runSmoke();
    const b = await runSmoke();
    const c = await runSmoke({ env: { SMOKE_SEED: '8' } });
    expect(b.places).toEqual(a.places);
    expect(c.places).not.toEqual(a.places);
  });

  it('draws the place asked for with SMOKE_PLACE, to repeat a failure', async () => {
    const { places } = await runSmoke({ env: { SMOKE_PLACE: '42' } });
    expect(places).toEqual(['42']);
  });

  it('only warns when the first place fails but another one works', async () => {
    const { code, output, places } = await runSmoke({ failedChecks: 1 });
    expect(places).toHaveLength(2);
    expect(places[1]).not.toBe(places[0]);
    expect(output).toContain('::warning::geoapify');
    expect(output).toContain(`SMOKE_PLACE=${places[0]}`);
    expect(output).not.toContain('::error::');
    expect(code).toBe(0);
  });

  it('is red when two different places fail (the key or the service)', async () => {
    const { code, output, places } = await runSmoke({ failedChecks: 2 });
    expect(places).toHaveLength(2);
    expect(output).toContain('::error::geoapify');
    expect(code).not.toBe(0);
  });

  it.each([
    [
      'send-push has no VAPID keys',
      { 'send-push': (res) => json(res, 500, { error: 'misconfigured' }) },
    ],
    [
      'send-push does not know the key check',
      {
        'send-push': (res, url, req) =>
          req.method === 'POST' ? json(res, 200, { sent: 0 }) : json(res, 405, {}),
      },
    ],
    [
      'Resend rejects the key',
      { 'delete-account': (res) => json(res, 502, { error: 'resend_rejected' }) },
    ],
    ['delete-account is not deployed', { 'delete-account': (res) => json(res, 404, {}) }],
  ])('is red when %s', async (_reason, broken) => {
    const { code, output } = await runSmoke({ broken });
    expect(output).toContain('::error::');
    expect(code).not.toBe(0);
  });

  it('is red when the web VAPID key differs from the function one, naming both without the rest', async () => {
    const { code, output } = await runSmoke({
      env: { EXPO_PUBLIC_VAPID_PUBLIC_KEY: 'BOtraClaveWeb999' },
    });
    expect(output).toContain('::error::vapid: la clave pública de la web');
    expect(output).toContain('BOtraCla…');
    expect(output).not.toContain('BOtraClaveWeb999');
    expect(code).not.toBe(0);
  });

  it('only warns when the web variable is not set', async () => {
    const { code, output } = await runSmoke({ env: { EXPO_PUBLIC_VAPID_PUBLIC_KEY: '' } });
    expect(output).toContain('::warning::vapid');
    expect(code).toBe(0);
  });

  it('fails at once when a required variable is missing', async () => {
    const { code, output } = await runSmoke({ env: { SUPABASE_PUBLISHABLE_KEY: '' } });
    expect(output).toContain('Falta SUPABASE_PUBLISHABLE_KEY');
    expect(code).not.toBe(0);
  });
});
