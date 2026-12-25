import {
  lastMissingIs,
  missingSentence,
  missingSteps,
  readinessSteps,
  setupTarget,
} from './readinessLogic';

const CLASE = { singular: 'clase', plural: 'clases', gender: 'f' } as const;

const none = { hasClasses: false, hasPrice: false, hasPayment: false };
const all = { hasClasses: true, hasPrice: true, hasPayment: true };

describe('readinessLogic', () => {
  it('lists the three steps, each leading to the form that completes it', () => {
    const steps = readinessSteps(none, CLASE);
    expect(steps.map((s) => s.id)).toEqual(['classes', 'price', 'payment']);
    expect(steps.map((s) => s.href)).toEqual([
      '/comercio?abrir=horario',
      '/comercio/datos?abrir=precio',
      '/comercio/datos?abrir=cobro',
    ]);
  });

  it('reads only known form names from the "abrir" param', () => {
    expect(setupTarget('horario')).toBe('horario');
    expect(setupTarget(['cobro', 'precio'])).toBe('cobro');
    expect(setupTarget('otra')).toBeUndefined();
    expect(setupTarget(undefined)).toBeUndefined();
  });

  it('has nothing missing when all is loaded', () => {
    expect(missingSteps(all)).toEqual([]);
    expect(missingSentence(all, CLASE)).toBe('');
  });

  it('says what is missing like a sentence', () => {
    expect(missingSentence({ ...all, hasPayment: false }, CLASE)).toBe('cargar los datos de cobro');
    expect(missingSentence({ ...all, hasPrice: false, hasPayment: false }, CLASE)).toBe(
      'cargar al menos un precio y los datos de cobro',
    );
    expect(missingSentence(none, CLASE)).toBe(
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
