import { buildPriceComparison } from './priceComparison';
import type { PriceOption } from './pricingApi';

const CLASE = { singular: 'clase', plural: 'clases', gender: 'f' } as const;

const option = (over: Partial<PriceOption>): PriceOption => ({
  id: 'x',
  kind: 'pack',
  quantity: 4,
  priceArs: 110000,
  validityDays: 30,
  active: true,
  name: 'Pack de 4',
  conditions: null,
  isSpecial: false,
  peoplePerClass: 1,
  ...over,
});
const single = option({
  id: 's',
  kind: 'single',
  quantity: 1,
  priceArs: 30000,
  validityDays: null,
});

describe('buildPriceComparison', () => {
  it('puts the single class first and computes per-class price and saving', () => {
    const { regular } = buildPriceComparison([option({ id: 'p' }), single], CLASE);
    expect(regular.map((r) => r.id)).toEqual(['s', 'p']);
    expect(regular[0]).toMatchObject({
      title: 'Clase suelta',
      perClassArs: 30000,
      validityDays: null,
    });
    expect(regular[0]?.savingsPercent).toBeNull();
    expect(regular[1]).toMatchObject({ perClassArs: 27500, savingsPercent: 8, validityDays: 30 });
  });
  it('shows no saving when there is no single class loaded', () => {
    const { regular } = buildPriceComparison([option({ id: 'p' })], CLASE);
    expect(regular).toHaveLength(1);
    expect(regular[0]).toMatchObject({ perClassArs: 27500, savingsPercent: null });
  });
  it('keeps special packs apart, with their conditions and people per class', () => {
    const { regular, specials } = buildPriceComparison(
      [
        single,
        option({ id: 'sp', isSpecial: true, conditions: 'Lunes a viernes', peoplePerClass: 2 }),
      ],
      CLASE,
    );
    expect(regular.map((r) => r.id)).toEqual(['s']);
    expect(specials[0]).toMatchObject({ conditions: 'Lunes a viernes', peoplePerClass: 2 });
  });
  it('spells out the classes and the saving in pesos, for one person and for a couple', () => {
    const { regular, specials } = buildPriceComparison(
      [
        single,
        option({ id: 'p' }),
        option({ id: 'c', isSpecial: true, priceArs: 200000, peoplePerClass: 2 }),
      ],
      CLASE,
    );
    expect(regular[0]).toMatchObject({ classesText: '1 clase', valueText: '$ 30.000 por clase' });
    expect(regular[1]).toMatchObject({
      classesText: '4 clases',
      valueText: '$ 27.500 por clase · ahorrás 8 % ($ 2.500 menos por clase)',
    });
    expect(specials[0]).toMatchObject({
      classesText: '4 clases × 2 personas = 8 clases',
      valueText: '$ 25.000 por clase por persona · ahorrás 17 % ($ 5.000 menos por clase)',
    });
  });
  it('shows the per-class price but no saving without a single class', () => {
    const { regular } = buildPriceComparison([option({ id: 'p' })], CLASE);
    expect(regular[0]?.valueText).toBe('$ 27.500 por clase');
  });
  it('is empty without prices', () => {
    expect(buildPriceComparison([], CLASE)).toEqual({ regular: [], specials: [] });
  });
});
