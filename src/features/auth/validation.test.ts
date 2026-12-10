import {
  firstName,
  isCompleteCode,
  isValidEmail,
  normalizeCode,
  nameFromMetadata,
  normalizeEmail,
  validateProfile,
} from './validation';

describe('email', () => {
  it('normalizes case and spaces', () => {
    expect(normalizeEmail('  Ana@Gumi.TEST ')).toBe('ana@gumi.test');
  });

  it.each(['ana@gumi.test', ' ana+x@mail.com.ar '])('accepts %s', (email) => {
    expect(isValidEmail(email)).toBe(true);
  });

  it.each(['', 'ana', 'ana@', 'ana@gumi', 'a na@gumi.test', '@gumi.test'])(
    'rejects "%s"',
    (email) => {
      expect(isValidEmail(email)).toBe(false);
    },
  );
});

describe('code', () => {
  it('keeps digits only and caps at 6', () => {
    expect(normalizeCode('12 34-56')).toBe('123456');
    expect(normalizeCode('1234567')).toBe('123456');
    expect(normalizeCode('abc')).toBe('');
  });

  it('is complete only with 6 digits', () => {
    expect(isCompleteCode('12345')).toBe(false);
    expect(isCompleteCode('123456')).toBe(true);
  });
});

describe('validateProfile', () => {
  it('requires a name', () => {
    expect(validateProfile({ fullName: '  ' }).fullName).toBeDefined();
  });

  it('accepts a name', () => {
    expect(validateProfile({ fullName: 'Ana' })).toEqual({});
  });
});

describe('nameFromMetadata', () => {
  it('uses the full name Google gives', () => {
    expect(nameFromMetadata({ full_name: ' Ana Pérez ', name: 'Ana' })).toBe('Ana Pérez');
  });

  it('falls back to name', () => {
    expect(nameFromMetadata({ full_name: '', name: 'Beto' })).toBe('Beto');
  });

  it('is empty for email sign-ins or odd values', () => {
    expect(nameFromMetadata(undefined)).toBe('');
    expect(nameFromMetadata({ full_name: 42 })).toBe('');
  });
});

describe('firstName', () => {
  it('keeps the first word', () => {
    expect(firstName('  Ana María Pérez ')).toBe('Ana');
  });
});
