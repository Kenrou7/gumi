import { directionsUrl, whatsappUrl } from './businessLinks';

describe('directionsUrl', () => {
  const address = 'Mafalda 865, Buenos Aires, CABA';
  const point = { latitude: -34.62, longitude: -58.46 };

  it('navigates to the written address, not to the point Google would re-address', () => {
    // 1VNhlEv2: with destination=<lat>,<lng> Google showed another address than the shop's.
    const url = directionsUrl({ address, ...point });
    expect(url).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=Mafalda%20865%2C%20Buenos%20Aires%2C%20CABA%2C%20Argentina',
    );
    expect(url).not.toContain('-34.62');
  });

  it('searches by address (encoded) without coordinates', () => {
    expect(directionsUrl({ address, latitude: null, longitude: null })).toBe(
      'https://www.google.com/maps/search/?api=1&query=Mafalda%20865%2C%20Buenos%20Aires%2C%20CABA%2C%20Argentina',
    );
    expect(directionsUrl({ address: 'A&B #1/2?', latitude: null, longitude: null })).toBe(
      'https://www.google.com/maps/search/?api=1&query=A%26B%20%231%2F2%3F%2C%20Argentina',
    );
  });

  it('does not repeat the country when the address already has it', () => {
    expect(directionsUrl({ address: '  Montes de Oca 900, CABA, argentina ', ...point })).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=Montes%20de%20Oca%20900%2C%20CABA%2C%20argentina',
    );
  });

  it('navigates even with a zero coordinate (zero is a value)', () => {
    expect(directionsUrl({ address, latitude: 0, longitude: 0 })).toContain('/maps/dir/');
  });

  it('is null without an address, even with coordinates', () => {
    expect(directionsUrl({ address: '', latitude: null, longitude: null })).toBeNull();
    expect(directionsUrl({ address: '   ', ...point })).toBeNull();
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
