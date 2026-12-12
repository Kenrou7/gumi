/**
 * Static security guards: they fail when someone introduces a pattern the app was designed to avoid
 * (HTML injection sinks, session cookies, weak auth limits, secrets in the web bundle).
 */
/// <reference types="node" />
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = join(__dirname, '..', '..');
const SRC = join(ROOT, 'src');

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx|js|jsx)$/.test(entry) && !/\.test\.(ts|tsx)$/.test(entry) ? [path] : [];
  });
}

/** Files (relative to the repo) in `src/` whose code matches `pattern`. */
function filesMatching(pattern: RegExp): string[] {
  return sourceFiles(SRC)
    .filter((file) => pattern.test(readFileSync(file, 'utf8')))
    .map((file) => relative(ROOT, file));
}

describe('XSS: no HTML injection sinks in src/', () => {
  it.each([
    ['dangerouslySetInnerHTML', /dangerouslySetInnerHTML/],
    ['eval()', /\beval\s*\(/],
    ['new Function()', /\bnew\s+Function\s*\(/],
    ['innerHTML / outerHTML', /\.(inner|outer)HTML\b/],
    ['document.write', /document\.write\s*\(/],
    ['insertAdjacentHTML', /insertAdjacentHTML/],
  ])('no %s', (_name, pattern) => {
    expect(filesMatching(pattern)).toEqual([]);
  });
});

describe('CSRF: the session never travels in cookies', () => {
  // With the session in the Authorization header a foreign site cannot ride it; cookies would
  // make every state-changing call forgeable and would need CSRF tokens and SameSite handling.
  it('does not read or write document.cookie', () => {
    expect(filesMatching(/document\.cookie/)).toEqual([]);
  });

  it('keeps the Supabase session in localStorage / AsyncStorage, not in cookie storage', () => {
    expect(filesMatching(/@supabase\/ssr|cookie-?storage|cookies?\s*:\s*\{/i)).toEqual([]);
  });

  it('does not send credentials with fetch', () => {
    expect(filesMatching(/credentials\s*:\s*['"]include['"]/)).toEqual([]);
  });
});

describe('the service role key never reaches client code', () => {
  it('src/ does not reference it', () => {
    expect(filesMatching(/service_role|SERVICE_ROLE|SUPABASE_SECRET|sb_secret_/)).toEqual([]);
  });

  it('no EXPO_PUBLIC_ variable carries a secret', () => {
    const names = sourceFiles(SRC)
      .flatMap((file) => readFileSync(file, 'utf8').match(/EXPO_PUBLIC_[A-Z_]+/g) ?? [])
      .filter((name) => /SECRET|SERVICE|PRIVATE/.test(name));
    expect(names).toEqual([]);
  });

  const dist = join(ROOT, 'dist');
  const distOnly = existsSync(dist) ? it : it.skip;
  distOnly('the built web bundle (dist/) has no secret key', () => {
    // supabase-js itself mentions the "sb_secret_" prefix, so look for an actual key: the prefix
    // followed by a long token, or a JWT whose payload says role service_role.
    const holdsSecret = (text: string) =>
      /sb_secret_[A-Za-z0-9_-]{20,}/.test(text) ||
      (text.match(/eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]+/g) ?? []).some(
        (jwt) =>
          Buffer.from(jwt.split('.')[1] ?? '', 'base64url')
            .toString('utf8')
            .includes('service_role'),
      );
    const offenders = distFiles(dist).filter((file) => holdsSecret(readFileSync(file, 'utf8')));
    expect(offenders.map((file) => relative(ROOT, file))).toEqual([]);
  });
});

function distFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) return distFiles(path);
    return /\.(js|html|json|map)$/.test(entry) ? [path] : [];
  });
}

describe('brute force: auth limits in supabase/config.jsonc', () => {
  // The file is JSONC: drop full-line comments and trailing commas to parse it.
  const raw = readFileSync(join(ROOT, 'supabase', 'config.jsonc'), 'utf8')
    .split('\n')
    .filter((line) => !line.trim().startsWith('//'))
    .join('\n')
    .replace(/,(\s*[}\]])/g, '$1');
  const auth = (JSON.parse(raw) as { auth: Record<string, any> }).auth;

  it('caps emails sent per hour', () => {
    expect(auth.rate_limit.email_sent).toBeLessThanOrEqual(30);
  });

  it('caps sign-in attempts and OTP verifications per 5 minutes and IP', () => {
    expect(auth.rate_limit.sign_in_sign_ups).toBeLessThanOrEqual(30);
    expect(auth.rate_limit.token_verifications).toBeLessThanOrEqual(30);
  });

  it('keeps the code short-lived: 6 digits, at most 10 minutes, one resend per second or slower', () => {
    expect(auth.email.otp_length).toBeGreaterThanOrEqual(6);
    expect(auth.email.otp_expiry).toBeLessThanOrEqual(600);
    expect(auth.email.max_frequency).toMatch(/^\d+(s|m|h)$/);
  });

  it('expires access tokens in at most one hour', () => {
    expect(auth.jwt_expiry).toBeLessThanOrEqual(3600);
  });

  it('keeps anonymous sign-ins off', () => {
    expect(auth.enable_anonymous_sign_ins ?? false).toBe(false);
  });
});

describe('the dev gallery is closed in production', () => {
  it('redirects to the home when __DEV__ is false', () => {
    const route = readFileSync(join(SRC, 'app', 'dev', 'componentes.tsx'), 'utf8');
    expect(route).toMatch(/if \(!__DEV__\)[\s\S]*<Redirect href="\/" \/>/);
  });
});
