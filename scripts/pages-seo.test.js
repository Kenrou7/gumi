const { brandTags, injectHead, buildSitemap, buildRobotsTxt } = require('./pages-seo-lib.cjs');

const APP_URL = 'https://gumi.ar/';
const page =
  '<!DOCTYPE html><html lang="en"><head><meta charSet="utf-8"/></head><body></body></html>';

describe('injectHead', () => {
  it('sets the page language, a default title and the link preview', () => {
    const html = injectHead(page, { appUrl: APP_URL, pathname: '/' });
    expect(html).toContain('<html lang="es-AR"');
    expect(html).toContain('<title>Gumi: turnos para tus clases</title>');
    expect(injectHead(page, { appUrl: APP_URL, pathname: '/ingresar' })).toContain(
      '<title>Gumi</title>',
    );
    expect(html).toContain('rel="manifest"');
    expect(html).toContain('rel="apple-touch-icon"');
    expect(html).toContain('property="og:image" content="https://gumi.ar/og-image.png"');
    expect(html).toContain('name="twitter:card" content="summary_large_image"');
  });

  it('keeps a title the page already has', () => {
    const html = injectHead(page.replace('<head>', '<head><title>Términos</title>'), {
      appUrl: APP_URL,
      pathname: '/terminos',
    });
    expect(html.match(/<title/g)).toHaveLength(1);
  });

  it('does not repeat a description or og:title the screen already set', () => {
    const own =
      '<head><title>T</title><meta name="description" content="propia"/><meta property="og:title" content="T"/>';
    const html = injectHead(page.replace('<head>', own), {
      appUrl: APP_URL,
      pathname: '/terminos',
    });
    expect(html.match(/name="description"/g)).toHaveLength(1);
    expect(html.match(/property="og:title"/g)).toHaveLength(1);
    expect(html).toContain('property="og:image"');
  });

  it('adds canonical and og:url on public pages, built from the app URL', () => {
    expect(injectHead(page, { appUrl: APP_URL, pathname: '/' })).toContain(
      '<link rel="canonical" href="https://gumi.ar/"/>',
    );
    expect(injectHead(page, { appUrl: APP_URL, pathname: '/terminos' })).toContain(
      '<meta property="og:url" content="https://gumi.ar/terminos"/>',
    );
  });

  it('adds no canonical on pages that are not public', () => {
    expect(injectHead(page, { appUrl: APP_URL, pathname: '/ingresar' })).not.toContain('canonical');
    expect(injectHead(page, { appUrl: APP_URL, pathname: '/[slug]' })).not.toContain('canonical');
  });
});

describe('brandTags', () => {
  it('fails on an invalid app URL instead of publishing broken links', () => {
    expect(() => brandTags('gumi')).toThrow();
  });
});

describe('buildSitemap', () => {
  it('lists the fixed public pages under the app URL', () => {
    const xml = buildSitemap(APP_URL);
    for (const path of ['/', '/terminos', '/privacidad']) {
      expect(xml).toContain(`<loc>https://gumi.ar${path}</loc>`);
    }
    expect(xml).not.toContain('ingresar');
  });
});

describe('buildRobotsTxt', () => {
  it('allows the public pages, blocks private ones and points to the sitemap', () => {
    const robots = buildRobotsTxt({
      noindex: false,
      appUrl: APP_URL,
      privatePaths: ['/ingresar$', '/dev/'],
    });
    expect(robots).toContain('Allow: /\n');
    expect(robots).toContain('Disallow: /ingresar$\nDisallow: /dev/\n');
    expect(robots).toContain('Sitemap: https://gumi.ar/sitemap.xml');
  });

  it('closes the site to everyone but link-preview crawlers when noindex is on', () => {
    const robots = buildRobotsTxt({ noindex: true, appUrl: APP_URL });
    expect(robots).toMatch(/User-agent: WhatsApp\n(User-agent: [^\n]+\n)*Allow: \/\n/);
    expect(robots).toContain('User-agent: facebookexternalhit');
    expect(robots.endsWith('User-agent: *\nDisallow: /\n')).toBe(true);
  });
});

describe('pages-seo.mjs on a built folder', () => {
  const { execFileSync } = require('node:child_process');
  const fs = require('node:fs');
  const os = require('node:os');
  const path = require('node:path');

  const build = (env) => {
    const dist = fs.mkdtempSync(path.join(os.tmpdir(), 'gumi-seo-'));
    for (const file of ['index', 'terminos', 'privacidad', 'ingresar', '[slug]']) {
      fs.writeFileSync(path.join(dist, `${file}.html`), page);
    }
    fs.mkdirSync(path.join(dist, 'dev'));
    fs.writeFileSync(path.join(dist, 'dev', 'componentes.html'), page);
    execFileSync('node', [path.join(__dirname, 'pages-seo.mjs'), dist], {
      env: {
        ...process.env,
        EXPO_PUBLIC_ENV: '',
        EXPO_PUBLIC_SUPABASE_URL: 'https://abc.supabase.co',
        EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_x',
        ...env,
      },
      stdio: 'pipe',
    });
    return dist;
  };

  it('writes robots.txt and sitemap.xml that match the pages and the app URL', () => {
    const dist = build({ EXPO_PUBLIC_APP_URL: 'https://gumi.ar' });
    const robots = fs.readFileSync(path.join(dist, 'robots.txt'), 'utf8');
    expect(robots).toContain('Disallow: /ingresar$');
    expect(robots).toContain('Disallow: /dev/');
    expect(robots).not.toContain('terminos');
    expect(robots).not.toContain('slug');
    expect(robots).toContain('Sitemap: https://gumi.ar/sitemap.xml');
    expect(fs.readFileSync(path.join(dist, 'sitemap.xml'), 'utf8')).toContain(
      '<loc>https://gumi.ar/privacidad</loc>',
    );
    const terms = fs.readFileSync(path.join(dist, 'terminos.html'), 'utf8');
    expect(terms).toContain('<title>Términos y condiciones · Gumi</title>');
    expect(terms).toContain('<html lang="es-AR"');
  });

  it('publishes no sitemap and closes robots.txt on the dev site', () => {
    const dist = build({
      EXPO_PUBLIC_APP_URL: 'https://dev.gumi.ar',
      EXPO_PUBLIC_ENV: 'development',
    });
    expect(fs.readFileSync(path.join(dist, 'robots.txt'), 'utf8')).toContain('Disallow: /');
    expect(fs.existsSync(path.join(dist, 'sitemap.xml'))).toBe(false);
  });

  it('writes the public config the business preview Function reads', () => {
    const dist = build({ EXPO_PUBLIC_APP_URL: 'https://gumi.ar' });
    expect(JSON.parse(fs.readFileSync(path.join(dist, 'preview-config.json'), 'utf8'))).toEqual({
      appUrl: 'https://gumi.ar',
      supabaseUrl: 'https://abc.supabase.co',
      supabaseKey: 'sb_publishable_x',
    });
  });

  it('fails without the Supabase address, which the business preview needs', () => {
    expect(() =>
      build({ EXPO_PUBLIC_APP_URL: 'https://gumi.ar', EXPO_PUBLIC_SUPABASE_URL: '' }),
    ).toThrow();
  });

  it('fails without EXPO_PUBLIC_APP_URL instead of publishing relative links', () => {
    expect(() => build({ EXPO_PUBLIC_APP_URL: '' })).toThrow();
  });
});
