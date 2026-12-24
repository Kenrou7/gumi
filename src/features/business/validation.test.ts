import { slugify, validateBusinessProfile, validateSlug } from './validation';

const valid = {
  name: 'Mi Estudio',
  address: '',
  location: null,
  contactPhone: '',
  description: '',
};

describe('slugify', () => {
  it('drops accents and symbols', () => {
    expect(slugify('  Taller Ñandú Alfarería! ')).toBe('taller-nandu-alfareria');
  });

  it('caps the length without leaving a trailing dash', () => {
    expect(slugify(`${'a'.repeat(39)} bbb`)).toBe('a'.repeat(39));
  });

  it('returns an empty string when nothing usable is left', () => {
    expect(slugify('¡¡¡')).toBe('');
  });
});

describe('validateSlug', () => {
  it.each(['mi-estudio', 'abc', 'yoga2'])('accepts %s', (slug) => {
    expect(validateSlug(slug)).toBeNull();
  });

  it.each(['ab', '-a-b', 'a--b', 'A-b', 'a b', 'a'.repeat(41)])('rejects %s', (slug) => {
    expect(validateSlug(slug)).not.toBeNull();
  });
});

describe('validateBusinessProfile', () => {
  it('accepts a name alone', () => {
    expect(validateBusinessProfile(valid)).toEqual({});
  });

  it('requires the name', () => {
    expect(validateBusinessProfile({ ...valid, name: '   ' }).name).toBeDefined();
  });

  it('checks the phone format only when given', () => {
    expect(
      validateBusinessProfile({ ...valid, contactPhone: 'llamame' }).contactPhone,
    ).toBeDefined();
    expect(validateBusinessProfile({ ...valid, contactPhone: '+54 11 5555-1234' })).toEqual({});
  });

  it('accepts a description of exactly 500 characters', () => {
    const description = 'x'.repeat(500);
    expect(validateBusinessProfile({ ...valid, description }).description).toBeUndefined();
  });

  it('bounds the description', () => {
    const description = 'x'.repeat(501);
    expect(validateBusinessProfile({ ...valid, description }).description).toBeDefined();
  });
});
