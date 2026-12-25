import { activityWord, buildVocabulary, FALLBACK_VOCABULARY } from './businessVocabulary';
import { NEUTRAL_BOOKING } from './vocabulary';

const booker = { kind: 'booker', id: 'b', singular: 'paciente', plural: 'pacientes', gender: 'm' };
const clase = { kind: 'activity', id: 'a1', singular: 'clase', plural: 'clases', gender: 'f' };
const sesion = { kind: 'activity', id: 'a2', singular: 'sesión', plural: 'sesiones', gender: 'f' };

describe('buildVocabulary', () => {
  it('reads who books and each activity', () => {
    const vocabulary = buildVocabulary([booker, clase, sesion]);
    expect(vocabulary.booker.plural).toBe('pacientes');
    expect(activityWord(vocabulary, 'a2').singular).toBe('sesión');
  });

  it('uses the shared word for the shop when every activity agrees', () => {
    expect(buildVocabulary([booker, clase, { ...clase, id: 'a3' }]).bookable.singular).toBe(
      'clase',
    );
  });

  it('falls back to the neutral word when activities differ or there are none', () => {
    expect(buildVocabulary([booker, clase, sesion]).bookable).toEqual(NEUTRAL_BOOKING);
    expect(buildVocabulary([booker]).bookable).toEqual(NEUTRAL_BOOKING);
  });

  it('defaults who books to "clientes" without a row', () => {
    expect(buildVocabulary([]).booker.plural).toBe('clientes');
  });
});

describe('activityWord', () => {
  it('uses the shop-wide word for an unknown or missing activity', () => {
    const vocabulary = buildVocabulary([booker, clase]);
    expect(activityWord(vocabulary, 'nope').singular).toBe('clase');
    expect(activityWord(vocabulary, null).singular).toBe('clase');
    expect(activityWord(FALLBACK_VOCABULARY, 'x')).toEqual(NEUTRAL_BOOKING);
  });
});
