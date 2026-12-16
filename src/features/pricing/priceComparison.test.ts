import { buildPriceComparison } from './priceComparison';
import type { PriceOption } from './pricingApi';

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
    const { regular } = buildPriceComparison([option({ id: 'p' }), single]);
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
    const { regular } = buildPriceComparison([option({ id: 'p' })]);
    expect(regular).toHaveLength(1);
    expect(regular[0]).toMatchObject({ perClassArs: 27500, savingsPercent: null });
  });
  it('keeps special packs apart, with their conditions and people per class', () => {
    const { regular, specials } = buildPriceComparison([
      single,
      option({ id: 'sp', isSpecial: true, conditions: 'Lunes a viernes', peoplePerClass: 2 }),
    ]);
    expect(regular.map((r) => r.id)).toEqual(['s']);
    expect(specials[0]).toMatchObject({ conditions: 'Lunes a viernes', peoplePerClass: 2 });
  });
  it('is empty without prices', () => {
    expect(buildPriceComparison([])).toEqual({ regular: [], specials: [] });
  });
});
