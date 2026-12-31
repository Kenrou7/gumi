const { buildRedirects } = require('./pages-redirects-lib.cjs');

const file = (name) => ({ name, isDirectory: false });
const dir = (name) => ({ name, isDirectory: true });

describe('buildRedirects', () => {
  const rules = buildRedirects([
    file('index.html'),
    file('[slug].html'),
    file('+not-found.html'),
    file('terminos.html'),
    file('favicon.svg'),
    file('manifest.webmanifest'),
    file('robots.txt'),
    file('_redirects'),
    dir('(app)'),
    dir('assets'),
    dir('_expo'),
    dir('profe'),
    dir('comercio'),
  ]);

  it('gives each static file its own rule so the business catch-all does not serve it', () => {
    expect(rules).toContain('/favicon.svg  /favicon.svg  200');
    expect(rules).toContain('/manifest.webmanifest  /manifest.webmanifest  200');
    expect(rules).toContain('/robots.txt  /robots.txt  200');
  });

  it('keeps real pages and folders, and skips the business route and config files', () => {
    expect(rules).toContain('/terminos  /terminos  200');
    expect(rules).toContain('/profe  /profe  200');
    // The business screens live under /comercio: it must not fall into /:slug.
    expect(rules).toContain('/comercio  /comercio  200');
    expect(rules.join('\n')).not.toMatch(/\[slug\]\.html|_redirects|\(app\)|assets|_expo|index/);
  });

  it('puts the business catch-all last', () => {
    expect(rules[rules.length - 1]).toBe('/:slug  /[slug]  200');
  });
});
