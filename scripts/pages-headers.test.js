const {
  buildCsp,
  buildHeadersFile,
  buildRobotsTxt,
  inlineScriptHashes,
} = require('./pages-headers-lib.cjs');

describe('dev site is not indexed', () => {
  it('adds X-Robots-Tag and a closed robots.txt only when noindex is on', () => {
    expect(buildHeadersFile('x', { noindex: true })).toContain('X-Robots-Tag: noindex');
    expect(buildHeadersFile('x')).not.toContain('X-Robots-Tag');
    expect(buildRobotsTxt({ noindex: true })).toContain('Disallow: /');
    expect(buildRobotsTxt({ noindex: false })).not.toContain('Disallow: /');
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
  it('fails on an invalid Supabase URL', () => {
    expect(() => buildCsp({ supabaseUrl: 'nope', scriptHashes: [] })).toThrow();
  });
});

describe('buildHeadersFile', () => {
  it('lists the security headers for every path', () => {
    const file = buildHeadersFile('default-src');
    expect(file.startsWith('/*\n')).toBe(true);
    for (const h of [
      'X-Frame-Options',
      'X-Content-Type-Options',
      'Referrer-Policy',
      'Permissions-Policy',
    ]) {
      expect(file).toContain(h);
    }
  });
});
