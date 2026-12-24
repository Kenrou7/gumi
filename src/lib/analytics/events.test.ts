import { scrubUrls, stripUrl } from './events';

describe('stripUrl', () => {
  it('removes query string and hash', () => {
    expect(stripUrl('https://gumi.ar/ingresar?code=abc#token=x')).toBe('https://gumi.ar/ingresar');
  });
  it('leaves other values alone', () => {
    expect(stripUrl(undefined)).toBeUndefined();
    expect(stripUrl('https://gumi.ar/barracas')).toBe('https://gumi.ar/barracas');
  });
});

describe('scrubUrls', () => {
  it('cleans the URL properties and keeps the rest', () => {
    const event = scrubUrls({
      properties: { $current_url: 'https://gumi.ar/x?code=1', $referrer: 'https://a.b/?q=1', n: 1 },
    });
    expect(event.properties).toEqual({
      $current_url: 'https://gumi.ar/x',
      $referrer: 'https://a.b/',
      n: 1,
    });
  });
  it('passes through events without properties', () => {
    expect(scrubUrls(null)).toBeNull();
    expect(scrubUrls({})).toEqual({});
  });
});
