import { directionsUrl, whatsappUrl } from './businessLinks';

describe('directionsUrl', () => {
  const address = 'Montesquieu 746, Córdoba';

  it('navigates to the exact point when there are coordinates', () => {
    expect(directionsUrl({ address, latitude: -31.4201, longitude: -64.1888 })).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=-31.4201,-64.1888',
    );
  });

  it('searches by address (encoded) without coordinates', () => {
    expect(directionsUrl({ address, latitude: null, longitude: null })).toBe(
      'https://www.google.com/maps/search/?api=1&query=Montesquieu%20746%2C%20C%C3%B3rdoba',
    );
    expect(directionsUrl({ address: 'A&B #1/2?', latitude: null, longitude: null })).toBe(
      'https://www.google.com/maps/search/?api=1&query=A%26B%20%231%2F2%3F',
    );
  });

  it('keeps a zero coordinate (zero is a value)', () => {
    expect(directionsUrl({ address, latitude: 0, longitude: 0 })).toContain('destination=0,0');
  });

  it('is null without an address, even with coordinates', () => {
    expect(directionsUrl({ address: '', latitude: null, longitude: null })).toBeNull();
    expect(directionsUrl({ address: '   ', latitude: -31.4, longitude: -64.1 })).toBeNull();
  });
});

describe('whatsappUrl', () => {
  it.each([
    ['+54 9 11 5555-1234', 'https://wa.me/5491155551234'],
    ['011 5555-1234', 'https://wa.me/5491155551234'],
    ['54 11 5555 1234', 'https://wa.me/5491155551234'],
    ['11 5555 1234', 'https://wa.me/5491155551234'],
  ])('normalizes %s', (phone, url) => {
    expect(whatsappUrl(phone)).toBe(url);
  });

  it('drops the local "15" mobile prefix after the area code', () => {
    expect(whatsappUrl('011 15 5555-1234')).toBe('https://wa.me/5491155551234');
    expect(whatsappUrl('351 15 123 4567')).toBe('https://wa.me/5493511234567');
  });

  it('is null for an invalid number', () => {
    expect(whatsappUrl('abc')).toBeNull();
    expect(whatsappUrl('12345')).toBeNull();
    expect(whatsappUrl('')).toBeNull();
  });
});
