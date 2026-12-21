import { EXAMPLE_LEGAL_ENTITY, loadLegalEntity } from './legalEntity';

const REAL = {
  EXPO_PUBLIC_ENV: 'production',
  EXPO_PUBLIC_LEGAL_OWNER_NAME: ' Titular Real ',
  EXPO_PUBLIC_LEGAL_TAX_ID: '27-11111111-4',
  EXPO_PUBLIC_LEGAL_ADDRESS: 'Otra calle 456',
  EXPO_PUBLIC_LEGAL_EMAIL: 'hola@example.org',
};

describe('loadLegalEntity', () => {
  it('reads and trims the variables of a deployed build', () => {
    expect(loadLegalEntity(REAL)).toEqual({
      ownerName: 'Titular Real',
      taxId: '27-11111111-4',
      address: 'Otra calle 456',
      email: 'hola@example.org',
    });
  });

  it('uses the example values outside a deployed build', () => {
    expect(loadLegalEntity({})).toEqual(EXAMPLE_LEGAL_ENTITY);
  });

  it('fails a deployed build when a variable is missing or blank', () => {
    expect(() =>
      loadLegalEntity({
        ...REAL,
        EXPO_PUBLIC_LEGAL_TAX_ID: ' ',
        EXPO_PUBLIC_LEGAL_EMAIL: undefined,
      }),
    ).toThrow(/EXPO_PUBLIC_LEGAL_TAX_ID, EXPO_PUBLIC_LEGAL_EMAIL/);
  });
});
