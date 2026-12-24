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
  it('cleans $set and $set_once (person profile URLs)', () => {
    const event = scrubUrls({
      properties: {},
      $set: { $current_url: 'https://gumi.ar/x?a=1#h' },
      $set_once: {
        $initial_current_url: 'https://dev.gumi.ar/?x=secreto',
        $initial_referrer: 'https://a.b/?q=1',
        other: 'y',
      },
    });
    expect(event.$set).toEqual({ $current_url: 'https://gumi.ar/x' });
    expect(event.$set_once).toEqual({
      $initial_current_url: 'https://dev.gumi.ar/',
      $initial_referrer: 'https://a.b/',
      other: 'y',
    });
  });
  it('passes through events without properties', () => {
    expect(scrubUrls(null)).toBeNull();
    expect(scrubUrls({})).toEqual({});
  });
});
