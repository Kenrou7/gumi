import { mapsUrl, whatsappUrl } from './businessLinks';

describe('mapsUrl', () => {
  it('encodes the address in a Google Maps search', () => {
    expect(mapsUrl('Montesquieu 746, Córdoba')).toBe(
      'https://www.google.com/maps/search/?api=1&query=Montesquieu%20746%2C%20C%C3%B3rdoba',
    );
  });

  it('is null without an address', () => {
    expect(mapsUrl('')).toBeNull();
    expect(mapsUrl('   ')).toBeNull();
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
