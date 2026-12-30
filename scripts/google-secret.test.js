// Runs scripts/check-google-secret.mjs against a fake Google token endpoint on localhost: the real
// answers only exist in the Deploy, so this checks each kind of answer turns the job green or red.
const http = require('node:http');
const path = require('node:path');
const { spawn } = require('node:child_process');

const { classifyGoogleAnswer, tokenRequestBody } = require('./google-secret-lib.cjs');

const SCRIPT = path.join(__dirname, 'check-google-secret.mjs');
const SECRET = 'GOCSPX-secreto-de-prueba';

describe('classifyGoogleAnswer', () => {
  it.each([
    ['invalid_grant', 'valid'],
    ['invalid_client', 'bad_client'],
    ['redirect_uri_mismatch', 'redirect_mismatch'],
    ['invalid_request', 'unexpected'],
    ['', 'unexpected'],
  ])('reads %p as %s', (error, state) => {
    expect(classifyGoogleAnswer({ error }).state).toBe(state);
  });

  it('proves nothing when the answer is not JSON', () => {
    expect(classifyGoogleAnswer(null).state).toBe('unexpected');
  });
});

describe('tokenRequestBody', () => {
  it('asks for a token with an invented code and the given redirect', () => {
    const body = tokenRequestBody({ clientId: 'id', clientSecret: 's', redirectUri: 'https://r' });
    expect(body.get('grant_type')).toBe('authorization_code');
    expect(body.get('code')).toMatch(/inventado/);
    expect(body.get('redirect_uri')).toBe('https://r');
  });
});

async function runCheck(answer, env = {}) {
  const requests = [];
  const server = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (chunk) => (raw += chunk));
    req.on('end', () => {
      requests.push(new URLSearchParams(raw));
      res.writeHead(answer.status ?? 400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(answer.body ?? {}));
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const result = await new Promise((resolve) => {
      const child = spawn('node', [SCRIPT], {
        env: {
          PATH: process.env.PATH,
          GOOGLE_AUTH_ENABLED: 'true',
          SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID: 'id.apps.googleusercontent.com',
          SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET: SECRET,
          SUPABASE_PROJECT_REF: 'abcdefgh',
          GOOGLE_TOKEN_URL: `http://127.0.0.1:${server.address().port}/token`,
          ...env,
        },
      });
      let output = '';
      child.stdout.on('data', (chunk) => (output += chunk));
      child.stderr.on('data', (chunk) => (output += chunk));
      child.on('close', (code) => resolve({ code, output }));
    });
    return { ...result, requests };
  } finally {
    server.close();
  }
}

describe('check-google-secret.mjs', () => {
  it('passes on invalid_grant and sends the project callback as redirect_uri', async () => {
    const { code, output, requests } = await runCheck({ body: { error: 'invalid_grant' } });
    expect(code).toBe(0);
    expect(output).toContain('Google acepta');
    expect(requests[0].get('redirect_uri')).toBe('https://abcdefgh.supabase.co/auth/v1/callback');
  });

  it('is red on invalid_client with a clear message, without printing the secret', async () => {
    const { code, output } = await runCheck({ body: { error: 'invalid_client' } });
    expect(code).not.toBe(0);
    expect(output).toContain('::error::Google rechaza el cliente OAuth');
    expect(output).not.toContain(SECRET);
  });

  it('does not blame the key for a redirect_uri mismatch', async () => {
    const { code, output } = await runCheck({ body: { error: 'redirect_uri_mismatch' } });
    expect(code).not.toBe(0);
    expect(output).toContain('No es la clave');
    expect(output).not.toContain('Google rechaza el cliente');
  });

  it('is red on an answer it does not know', async () => {
    const { code, output } = await runCheck({ status: 500, body: { error: 'backend_error' } });
    expect(code).not.toBe(0);
    expect(output).toContain('no se pudo probar el secret');
  });

  it('is red when Google cannot be reached', async () => {
    const { code, output } = await runCheck({}, { GOOGLE_TOKEN_URL: 'http://127.0.0.1:9/token' });
    expect(code).not.toBe(0);
    expect(output).toContain('No pude hablar con Google');
  });

  it('is skipped when Google is off in this environment', async () => {
    const { code, requests } = await runCheck({}, { GOOGLE_AUTH_ENABLED: 'false' });
    expect(code).toBe(0);
    expect(requests).toHaveLength(0);
  });

  it('is red when the secret is missing', async () => {
    const { code, output } = await runCheck({}, { SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET: '' });
    expect(code).not.toBe(0);
    expect(output).toContain('Falta SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET');
  });
});
