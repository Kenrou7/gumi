const { buildCsp, buildHeadersFile, inlineScriptHashes } = require('./pages-headers-lib.cjs');

describe('what is not indexed', () => {
  it('blocks the whole site (X-Robots-Tag on /*) only when noindex is on', () => {
    const allPaths = (file) => file.split('\n/*\n')[1];
    expect(allPaths(buildHeadersFile('x', { noindex: true }))).toContain(
      'X-Robots-Tag: noindex, nofollow',
    );
    expect(allPaths(buildHeadersFile('x'))).not.toContain('X-Robots-Tag');
  });
  it('always keeps the *.pages.dev address out of search results', () => {
    const file = buildHeadersFile('x');
    expect(file.startsWith('https://:project.pages.dev/*\n  X-Robots-Tag: noindex\n')).toBe(true);
  });
});

describe('inlineScriptHashes', () => {
  it('hashes inline scripts and ignores external ones', () => {
    const html =
      '<script defer="" src="/a.js"></script><script id="_R_">globalThis.x=true;</script>';
    const hashes = inlineScriptHashes(html);
    expect(hashes).toHaveLength(1);
    expect(hashes[0]).toMatch(/^'sha256-[A-Za-z0-9+/]+=*'$/);
  });
});

describe('buildCsp', () => {
  const csp = buildCsp({ supabaseUrl: 'https://abc.supabase.co/', scriptHashes: ["'sha256-x'"] });

  it('only allows the Supabase origin (plus local data:/blob: images) for connections', () => {
    // data:/blob: let the avatar picker fetch the image it resized in the browser; a regression
    // here made photo upload fail in production only ("Failed to fetch").
    expect(csp).toContain("connect-src 'self' data: blob: https://abc.supabase.co");
  });
  it('blocks framing, plugins and unhashed inline scripts', () => {
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("script-src 'self' 'sha256-x'");
    expect(csp).not.toMatch(/script-src[^;]*unsafe-inline/);
  });
  it('lets the browser send error reports to the Sentry host of the DSN, and only that', () => {
    const withSentry = buildCsp({
      supabaseUrl: 'https://abc.supabase.co',
      scriptHashes: [],
      sentryDsn: 'https://key@o1.ingest.de.sentry.io/42',
    });
    expect(withSentry).toContain(
      "connect-src 'self' data: blob: https://abc.supabase.co https://o1.ingest.de.sentry.io;",
    );
    expect(csp).not.toContain('sentry');
  });
  it('lets the browser send usage events to the PostHog host, and only that', () => {
    const withPosthog = buildCsp({
      supabaseUrl: 'https://abc.supabase.co',
      scriptHashes: [],
      posthogHost: 'https://eu.i.posthog.com',
    });
    expect(withPosthog).toContain(
      "connect-src 'self' data: blob: https://abc.supabase.co https://eu.i.posthog.com;",
    );
    expect(csp).not.toContain('posthog');
  });
  it('fails on an invalid Supabase URL', () => {
    expect(() => buildCsp({ supabaseUrl: 'nope', scriptHashes: [] })).toThrow();
  });
});

describe('buildHeadersFile', () => {
  it('lists the security headers for every path', () => {
    const file = buildHeadersFile('default-src');
    expect(file).toContain('\n/*\n  Content-Security-Policy');
    for (const h of [
      'X-Frame-Options',
      'X-Content-Type-Options',
      'Referrer-Policy',
      'Permissions-Policy',
    ]) {
      expect(file).toContain(h);
    }
  });

  it('lets the site itself ask for the location (nearby shops) but keeps the rest blocked', () => {
    const file = buildHeadersFile('default-src');
    expect(file).toContain('geolocation=(self)');
    expect(file).toContain('camera=()');
  });

  it('never lets the browser cache the service worker (a stale one would keep old push code)', () => {
    expect(buildHeadersFile('x')).toContain('\n/sw.js\n  Cache-Control: no-cache\n');
  });

  // Notifications and push are not features a Permissions-Policy can block: nothing to allow here.
  it('does not block the notification permission', () => {
    expect(buildHeadersFile('x')).not.toMatch(/Permissions-Policy:.*(notifications|push)/);
  });
});
