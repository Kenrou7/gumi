import {
  DEFAULT_BOOKABLE,
  NEUTRAL_BOOKING,
  guessGender,
  guessPlural,
  isValidWord,
  normalizeWord,
  phrase,
  sameWord,
  validateWord,
  wordFor,
  type Word,
} from './vocabulary';

const CLASE: Word = { singular: 'clase', plural: 'clases', gender: 'f' };
const TURNO: Word = DEFAULT_BOOKABLE;

describe('isValidWord / validateWord', () => {
  it('accepts letters, accents and inner spaces up to 20', () => {
    expect(isValidWord('sesión')).toBe(true);
    expect(isValidWord('clase de yoga')).toBe(true);
    expect(isValidWord('a'.repeat(20))).toBe(true);
  });

  it.each(['', ' clase', 'clase ', 'clase2', 'a'.repeat(21), 'doble  espacio'])(
    'rejects %p',
    (word) => expect(isValidWord(word)).toBe(false),
  );

  it('asks for both words', () => {
    expect(validateWord(CLASE)).toBeNull();
    expect(validateWord({ ...CLASE, plural: '' })).not.toBeNull();
    expect(validateWord({ ...CLASE, singular: 'x1' })).not.toBeNull();
  });
});

describe('normalizeWord / sameWord', () => {
  it('trims and lowercases', () => {
    expect(normalizeWord({ singular: ' Clase ', plural: 'CLASES', gender: 'f' })).toEqual(CLASE);
  });

  it('compares the three parts', () => {
    expect(sameWord(CLASE, { ...CLASE })).toBe(true);
    expect(sameWord(CLASE, { ...CLASE, gender: 'm' })).toBe(false);
  });
});

describe('guessPlural', () => {
  it.each([
    ['clase', 'clases'],
    ['turno', 'turnos'],
    ['sesión', 'sesiones'],
    ['consulta', 'consultas'],
    ['paciente', 'pacientes'],
    ['clienta', 'clientas'],
    ['lápiz', 'lápices'],
    ['masaje', 'masajes'],
    ['control', 'controles'],
    ['práctica', 'prácticas'],
    ['  Alumno ', 'alumnos'],
    ['', ''],
  ])('%p → %p', (singular, plural) => expect(guessPlural(singular)).toBe(plural));

  it('pluralises only the last word', () => {
    expect(guessPlural('hora libre')).toBe('hora libres');
  });
});

describe('guessGender', () => {
  it.each([
    ['práctica', 'f'],
    ['consulta', 'f'],
    ['sesión', 'f'],
    ['turno', 'm'],
    ['paciente', 'm'],
    ['masaje', 'm'],
  ] as const)('%p → %p', (singular, gender) => expect(guessGender(singular)).toBe(gender));
});

describe('wordFor', () => {
  it('picks singular for 1 and plural otherwise (including 0)', () => {
    expect(wordFor(CLASE, 1)).toBe('clase');
    expect(wordFor(CLASE, 3)).toBe('clases');
    expect(wordFor(CLASE, 0)).toBe('clases');
  });
});

describe('phrase', () => {
  it('fills the word and the feminine agreement', () => {
    expect(phrase('Tu {word} fue cancelad{a/o}', CLASE)).toBe('Tu clase fue cancelada');
  });

  it('fills the masculine agreement', () => {
    expect(phrase('Tu {word} fue cancelad{a/o}', TURNO)).toBe('Tu turno fue cancelado');
  });

  it('uses the plural, in the word and in the ending, when there are several', () => {
    expect(phrase('{n} {word} cancelad{a/o}', CLASE, 3)).toBe('3 clases canceladas');
    expect(phrase('{n} {word} cancelad{a/o}', TURNO, 2)).toBe('2 turnos cancelados');
  });

  it('uses the singular for exactly one', () => {
    expect(phrase('Te queda {n} {word}', TURNO, 1)).toBe('Te queda 1 turno');
  });

  it('capitalises when the tag is', () => {
    expect(phrase('{Word} cancelad{a/o}', CLASE)).toBe('Clase cancelada');
  });

  it('works with short articles', () => {
    expect(phrase('Cancelar {la/el} {word}', CLASE)).toBe('Cancelar la clase');
    expect(phrase('Cancelar {la/el} {word}', TURNO)).toBe('Cancelar el turno');
    expect(phrase('{n} {word} y {las/los} otr{as/os}', NEUTRAL_BOOKING, 1)).toBe(
      '1 reserva y las otras',
    );
  });

  it('leaves unknown tags as they are', () => {
    expect(phrase('{nada}', CLASE)).toBe('{nada}');
  });
});
