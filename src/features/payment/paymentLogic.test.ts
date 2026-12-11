import {
  formatWhatsapp,
  isValidCbu,
  normalizeWhatsapp,
  validatePaymentDraft,
  validatePaymentKey,
  validateWhatsapp,
  whatsappLink,
} from './paymentLogic';

const VALID_CBU = '0170099220000067797370';

describe('isValidCbu', () => {
  it('accepts a CBU with matching check digits', () => {
    expect(isValidCbu(VALID_CBU)).toBe(true);
  });
  it('rejects a wrong first or second check digit', () => {
    expect(isValidCbu('0170099120000067797370')).toBe(false);
    expect(isValidCbu('0170099220000067797371')).toBe(false);
  });
  it('rejects the wrong length or non digits', () => {
    expect(isValidCbu(VALID_CBU.slice(1))).toBe(false);
    expect(isValidCbu('01700992200000677973x0')).toBe(false);
  });
});

describe('validatePaymentKey', () => {
  it.each(['estudio.gumi', 'ana-profe', 'A1B2C3', 'a'.repeat(20)])('accepts alias %s', (alias) => {
    expect(validatePaymentKey(alias)).toBeUndefined();
  });
  it('accepts a valid CBU and ignores surrounding spaces', () => {
    expect(validatePaymentKey(` ${VALID_CBU} `)).toBeUndefined();
  });
  it.each(['', 'corto', 'a'.repeat(21), 'con espacio', 'ñandu.alias', 'a@b.com.ar'])(
    'rejects alias %j',
    (alias) => {
      expect(validatePaymentKey(alias)).toBeDefined();
    },
  );
  it('rejects numbers that are not 22 digits or fail the check digit', () => {
    expect(validatePaymentKey('123456789')).toMatch(/22 dígitos/);
    expect(validatePaymentKey('0170099220000067797371')).toMatch(/no es válido/);
  });
});

describe('normalizeWhatsapp', () => {
  it.each([
    '+54 9 11 5555-1234',
    '54 9 11 5555 1234',
    '+5491155551234',
    '54 11 5555 1234',
    '011 5555-1234',
    '(11) 5555-1234',
    '1155551234',
  ])('turns %s into the wa.me form', (input) => {
    expect(normalizeWhatsapp(input)).toBe('5491155551234');
  });
  it.each(['', 'abc', '555-1234', '+1 415 555 2671', '54 9 11 5555 12345', '+54 9 11 5555 123'])(
    'rejects %j',
    (input) => {
      expect(normalizeWhatsapp(input)).toBeNull();
    },
  );
  it('accepts an area code that is not Buenos Aires', () => {
    expect(normalizeWhatsapp('351 555 1234')).toBe('5493515551234');
  });
});

describe('validateWhatsapp', () => {
  it('asks for the number when empty and explains a bad one', () => {
    expect(validateWhatsapp(' ')).toMatch(/Poné el celular/);
    expect(validateWhatsapp('123')).toMatch(/código de área/);
    expect(validateWhatsapp('11 5555 1234')).toBeUndefined();
  });
});

describe('validatePaymentDraft', () => {
  const good = {
    paymentKey: 'estudio.gumi',
    holderName: 'Ana Profe',
    whatsapp: '11 5555 1234',
    instructions: '',
  };
  it('has no errors for a complete draft (instructions are optional)', () => {
    expect(validatePaymentDraft(good)).toEqual({});
  });
  it('flags each missing or bad field', () => {
    const errors = validatePaymentDraft({
      paymentKey: 'x',
      holderName: '  ',
      whatsapp: '',
      instructions: 'a'.repeat(201),
    });
    expect(Object.keys(errors).sort()).toEqual(
      ['holderName', 'instructions', 'paymentKey', 'whatsapp'].sort(),
    );
  });
});

describe('whatsapp links', () => {
  it('builds a wa.me link, with an encoded message when given', () => {
    expect(whatsappLink('5491155551234')).toBe('https://wa.me/5491155551234');
    expect(whatsappLink('5491155551234', 'Hola, pagué')).toBe(
      'https://wa.me/5491155551234?text=Hola%2C%20pagu%C3%A9',
    );
  });
  it('shows the number back in a readable form', () => {
    expect(formatWhatsapp('5491155551234')).toBe('+54 9 11 5555-1234');
  });
});
