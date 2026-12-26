import { cheapestUnitPrice, fromPriceText } from './pricingLogic';

const TURNO = { singular: 'turno', plural: 'turnos', gender: 'm' } as const;

const single = (priceArs: number) => ({ kind: 'single' as const, quantity: 1, priceArs });
const pack = (quantity: number, priceArs: number, extra = {}) => ({
  kind: 'pack' as const,
  quantity,
  priceArs,
  ...extra,
});

describe('cheapestUnitPrice', () => {
  it('is null without options', () => {
    expect(cheapestUnitPrice([])).toBeNull();
  });

  it('uses the single class when it is the only option', () => {
    expect(cheapestUnitPrice([single(8000)])).toEqual({ perUnitArs: 8000, packQuantity: null });
  });

  it('names the pack when it is cheaper per class than the single class', () => {
    expect(cheapestUnitPrice([single(8000), pack(4, 28000), pack(8, 50000)])).toEqual({
      perUnitArs: 6250,
      packQuantity: 8,
    });
  });

  it('keeps the single class when a pack costs more per class', () => {
    expect(cheapestUnitPrice([single(8000), pack(2, 17000)])).toEqual({
      perUnitArs: 8000,
      packQuantity: null,
    });
  });

  it('prefers the single class on a tie', () => {
    expect(cheapestUnitPrice([pack(4, 32000), single(8000)])).toEqual({
      perUnitArs: 8000,
      packQuantity: null,
    });
  });

  it('rounds to whole pesos', () => {
    expect(cheapestUnitPrice([pack(3, 10000)])?.perUnitArs).toBe(3333);
  });

  it('ignores special and couple packs', () => {
    const options = [
      single(8000),
      pack(10, 30000, { isSpecial: true }),
      pack(4, 12000, { peoplePerClass: 2 }),
    ];
    expect(cheapestUnitPrice(options)).toEqual({ perUnitArs: 8000, packQuantity: null });
  });
});

describe('fromPriceText', () => {
  it('names the pack it comes from', () => {
    expect(fromPriceText({ perUnitArs: 6250, packQuantity: 8 }, TURNO)).toBe(
      'Desde $ 6.250 por turno (pack de 8)',
    );
  });

  it('has no parentheses for the single class', () => {
    expect(fromPriceText({ perUnitArs: 8000, packQuantity: null }, TURNO)).toBe(
      'Desde $ 8.000 por turno',
    );
  });
});
