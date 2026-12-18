import { lastMissingIs, missingSentence, missingSteps, readinessSteps } from './readinessLogic';

const none = { hasClasses: false, hasPrice: false, hasPayment: false };
const all = { hasClasses: true, hasPrice: true, hasPayment: true };

describe('readinessLogic', () => {
  it('lists the three steps, each with where to set it up', () => {
    const steps = readinessSteps(none);
    expect(steps.map((s) => s.id)).toEqual(['classes', 'price', 'payment']);
    expect(steps.map((s) => s.href)).toEqual(['/profe', '/profe/comercio', '/profe/comercio']);
  });

  it('has nothing missing when all is loaded', () => {
    expect(missingSteps(all)).toEqual([]);
    expect(missingSentence(all)).toBe('');
  });

  it('says what is missing like a sentence', () => {
    expect(missingSentence({ ...all, hasPayment: false })).toBe('cargar los datos de cobro');
    expect(missingSentence({ ...all, hasPrice: false, hasPayment: false })).toBe(
      'cargar al menos un precio y los datos de cobro',
    );
    expect(missingSentence(none)).toBe(
      'cargar clases en la agenda, al menos un precio y los datos de cobro',
    );
  });

  it('hints only when that step is the last one missing', () => {
    expect(lastMissingIs({ ...all, hasPrice: false }, 'price')).toBe(true);
    expect(lastMissingIs({ ...all, hasPrice: false, hasPayment: false }, 'price')).toBe(false);
    expect(lastMissingIs(all, 'price')).toBe(false);
    expect(lastMissingIs(undefined, 'price')).toBe(false);
  });
});
