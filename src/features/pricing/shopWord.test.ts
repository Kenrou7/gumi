import { classesLabel, packSummary, peopleLabel, validatePack } from './pricingLogic';

const SESION = { singular: 'sesión', plural: 'sesiones', gender: 'f' } as const;
const draft = {
  name: '',
  conditions: '',
  quantity: '4',
  price: '110000',
  validityDays: '30',
  peoplePerClass: '1',
};

describe('pricing texts with the shop word', () => {
  it('writes the labels with the word of the shop', () => {
    expect(classesLabel(4, 2, SESION)).toBe('4 sesiones × 2 personas = 8 sesiones');
    expect(classesLabel(1, 1, SESION)).toBe('1 sesión');
    expect(peopleLabel(2, SESION)).toBe('2 personas por sesión');
    expect(packSummary(null, 59000, 2, 1, SESION)).toBe('$ 29.500 por sesión');
  });

  it('writes the pack errors with the word of the shop', () => {
    expect(validatePack({ ...draft, quantity: '1' }, SESION).quantity).toMatch(/sesiones/);
    expect(validatePack({ ...draft, peoplePerClass: '0' }, SESION).peoplePerClass).toMatch(
      /por sesión/,
    );
  });
});
