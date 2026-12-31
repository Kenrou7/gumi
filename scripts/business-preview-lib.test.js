const {
  isValidSlug,
  parseBusinessRow,
  buildBusinessTags,
  injectBusinessPreview,
} = require('./business-preview-lib.cjs');

const LOGO = '0b9c9c2e-5d0b-4f55-a0a5-111111111111/1700000000.jpg';
const options = { appUrl: 'https://gumi.ar', supabaseUrl: 'https://abc.supabase.co', slug: 'gumi' };
const business = {
  name: 'Alfarería Barracas',
  description: 'Clases de cerámica.',
  address: 'Av. Montes de Oca 1234',
  logoPath: LOGO,
};

const page = `<html><head><title>Gumi</title>
<meta name="description" content="Generica"/><meta property="og:title" content="Gumi"/>
<meta property="og:description" content="Generica"/><meta property="og:image" content="https://gumi.ar/og-image.png"/>
<meta property="og:image:width" content="1200"/><meta property="og:image:height" content="630"/>
<meta property="og:image:alt" content="Gumi, una gomita"/><meta name="twitter:card" content="summary_large_image"/>
<meta name="twitter:image" content="https://gumi.ar/og-image.png"/><meta property="og:site_name" content="Gumi"/>
</head><body></body></html>`;

describe('isValidSlug', () => {
  it.each(['gumi', 'alfareria-barracas', 'a1'])('accepts %s', (slug) => {
    expect(isValidSlug(slug)).toBe(true);
  });
  it.each(['', 'favicon.ico', 'Gumi', '-x', 'a/b', 'a'.repeat(61)])('rejects %j', (slug) => {
    expect(isValidSlug(slug)).toBe(false);
  });
});

describe('parseBusinessRow', () => {
  it('reads the first row', () => {
    expect(
      parseBusinessRow([{ name: ' Taller ', description: null, address: 'X 1', logo_path: LOGO }]),
    ).toEqual({ name: 'Taller', description: '', address: 'X 1', logoPath: LOGO });
  });

  it('is null with no rows or for a paused shop (the RPC hides its name)', () => {
    expect(parseBusinessRow([])).toBeNull();
    expect(parseBusinessRow([{ name: null }])).toBeNull();
    expect(parseBusinessRow({ message: 'error' })).toBeNull();
  });

  it('drops a logo path that does not look like one of ours', () => {
    expect(parseBusinessRow([{ name: 'T', logo_path: '../../x.jpg' }]).logoPath).toBeNull();
  });
});

describe('buildBusinessTags', () => {
  it('escapes the name and the description in tags and in the structured data', () => {
    const tags = buildBusinessTags(
      { ...business, name: 'A "B" <script>', description: 'x & </script><b>' },
      options,
    ).join('');
    expect(tags).not.toContain('<script>');
    expect(tags).toContain('A &quot;B&quot; &lt;script&gt;');
    expect(tags).toContain('x &amp; &lt;/script&gt;&lt;b&gt;');
    const ld = tags.match(/<script type="application\/ld\+json">(.*)<\/script>/)[1];
    expect(ld).not.toContain('<');
    expect(JSON.parse(ld).name).toBe('A "B" <script>');
  });

  it('uses the logo as image with the small card, and the business address as canonical', () => {
    const tags = buildBusinessTags(business, options).join('');
    expect(tags).toContain(
      `content="https://abc.supabase.co/storage/v1/object/public/business-logos/${LOGO}"`,
    );
    expect(tags).toContain('name="twitter:card" content="summary"');
    expect(tags).toContain('<link rel="canonical" href="https://gumi.ar/gumi"/>');
  });

  it('falls back to a sentence when there is no description, and cuts a long one', () => {
    expect(buildBusinessTags({ ...business, description: '' }, options).join('')).toContain(
      'Mirá los horarios y reservá en Alfarería Barracas.',
    );
    const long = buildBusinessTags({ ...business, description: 'palabra '.repeat(80) }, options)[1];
    expect(long).toMatch(/…"\/>$/);
    expect(long.length).toBeLessThan(260);
  });

  it('leaves the structured address out when the shop has none', () => {
    const tags = buildBusinessTags({ ...business, address: '' }, options).join('');
    expect(tags).not.toContain('PostalAddress');
  });
});

describe('injectBusinessPreview', () => {
  it('replaces the generic tags and keeps the rest', () => {
    const html = injectBusinessPreview(page, business, options);
    expect(html.match(/<title>/g)).toHaveLength(1);
    expect(html).toContain('<title>Alfarería Barracas · Gumi</title>');
    expect(html.match(/property="og:title"/g)).toHaveLength(1);
    expect(html.match(/property="og:image"/g)).toHaveLength(1);
    expect(html).not.toContain('Generica');
    expect(html).not.toContain('og-image.png');
    expect(html).not.toContain('summary_large_image');
    expect(html).not.toContain('og:image:width');
    expect(html).toContain('property="og:site_name"');
    expect(html.indexOf('Alfarería Barracas')).toBeLessThan(html.indexOf('</head>'));
  });

  it('keeps the generic image and card for a shop without logo', () => {
    const html = injectBusinessPreview(page, { ...business, logoPath: null }, options);
    expect(html).toContain('https://gumi.ar/og-image.png');
    expect(html).toContain('summary_large_image');
    expect(html).toContain('<title>Alfarería Barracas · Gumi</title>');
    expect(html).not.toContain('Generica');
  });
});
