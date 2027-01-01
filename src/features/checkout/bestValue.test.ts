import { bestValueChoice, samePlan } from './bestValue';
import type { PricedOption } from './checkoutLogic';

const single: PricedOption = { id: 's', kind: 'single', quantity: 1, priceArs: 8000 };
const pack4: PricedOption = { id: 'p4', kind: 'pack', quantity: 4, priceArs: 28000 };
const pack8: PricedOption = { id: 'p8', kind: 'pack', quantity: 8, priceArs: 50000 };

describe('bestValueChoice', () => {
  it('points at the pack with the lowest price per class and its saving', () => {
    const best = bestValueChoice(2, [single, pack4, pack8]);
    expect(best?.option.id).toBe('p8');
    expect(best?.savingsPercent).toBe(22);
    expect(best?.plan).toEqual({
      lines: [{ optionId: 'p8', kind: 'pack', quantity: 8, count: 1 }],
      total: 50000,
      credits: 8,
    });
  });

  it('buys several units when what is missing is more than one pack', () => {
    const best = bestValueChoice(9, [single, pack4, pack8]);
    expect(best?.plan.lines[0]?.count).toBe(2);
    expect(best?.plan.total).toBe(100000);
  });

  it('has no saving to show without a single class, but still offers the pack', () => {
    const best = bestValueChoice(1, [pack4, pack8]);
    expect(best?.option.id).toBe('p8');
    expect(best?.savingsPercent).toBeNull();
  });

  it('is null when no pack beats the single class', () => {
    expect(bestValueChoice(1, [single, { ...pack4, priceArs: 33000 }])).toBeNull();
    expect(bestValueChoice(1, [single, { ...pack4, priceArs: 32000 }])).toBeNull();
  });

  it('is null with nothing to pay', () => {
    expect(bestValueChoice(0, [single, pack8])).toBeNull();
  });

  it('ignores special and couple packs', () => {
    const special = { ...pack8, id: 'sp', priceArs: 10000, isSpecial: true };
    const couple = { ...pack8, id: 'cp', priceArs: 10000, peoplePerClass: 2 };
    expect(bestValueChoice(1, [single, special, couple])).toBeNull();
  });
});

describe('samePlan', () => {
  const plan = (id: string, count: number) => ({
    lines: [{ optionId: id, kind: 'pack' as const, quantity: 4, count }],
    total: 0,
    credits: 0,
  });

  it('compares options and amounts', () => {
    expect(samePlan(plan('a', 1), plan('a', 1))).toBe(true);
    expect(samePlan(plan('a', 1), plan('a', 2))).toBe(false);
    expect(samePlan(plan('a', 1), plan('b', 1))).toBe(false);
  });
});
