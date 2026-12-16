import { locationAfterAddressEdit, locationStatus, readLocation } from './locationLogic';

const point = { latitude: -34.60376, longitude: -58.38162 };

describe('locationAfterAddressEdit', () => {
  it('keeps the point when the address is the same (ignoring spaces)', () => {
    expect(locationAfterAddressEdit('Corrientes 1234', 'Corrientes 1234 ', point)).toBe(point);
  });

  it('drops the point when the address changes', () => {
    expect(locationAfterAddressEdit('Corrientes 1234', 'Corrientes 1235', point)).toBeNull();
  });

  it('stays empty when there was no point', () => {
    expect(locationAfterAddressEdit('', 'Corrientes 1234', null)).toBeNull();
  });
});

describe('locationStatus', () => {
  it('has no location without an address', () => {
    expect(locationStatus('  ', point)).toBe('no-address');
  });
  it('is pending when the address has no confirmed point', () => {
    expect(locationStatus('Corrientes 1234', null)).toBe('pending');
  });
  it('is confirmed with address and point', () => {
    expect(locationStatus('Corrientes 1234', point)).toBe('confirmed');
  });
});

describe('readLocation', () => {
  it('returns null for existing businesses without coordinates', () => {
    expect(readLocation(null, null)).toBeNull();
  });
  it('returns the pair', () => {
    expect(readLocation(-34.6, -58.4)).toEqual({ latitude: -34.6, longitude: -58.4 });
  });
});
