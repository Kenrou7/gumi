import {
  isCompleteCode,
  isValidEmail,
  normalizeCode,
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
    expect(validateProfile({ fullName: '  ', phone: '' }).fullName).toBeDefined();
  });

  it('accepts a missing phone', () => {
    expect(validateProfile({ fullName: 'Ana', phone: '' })).toEqual({});
  });

  it('accepts a normal phone', () => {
    expect(validateProfile({ fullName: 'Ana', phone: '+54 11 5555-1234' })).toEqual({});
  });

  it('rejects a malformed phone', () => {
    expect(validateProfile({ fullName: 'Ana', phone: 'hola' }).phone).toBeDefined();
  });
});
