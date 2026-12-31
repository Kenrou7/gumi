import {
  buildPaymentNotice,
  computeCheckout,
  describeOption,
  describePlanLines,
  pendingPaymentHint,
  pendingPaymentTitle,
  purchasableOptions,
  purchaseChoiceText,
  upgradeLabel,
  whatsappUrl,
  type PricedOption,
} from './checkoutLogic';

const CLASE = { singular: 'clase', plural: 'clases', gender: 'f' } as const;

const single: PricedOption = { id: 's', kind: 'single', quantity: 1, priceArs: 30000 };
const pack2: PricedOption = { id: 'p2', kind: 'pack', quantity: 2, priceArs: 59000 };
const pack4: PricedOption = { id: 'p4', kind: 'pack', quantity: 4, priceArs: 110000 };
const all = [single, pack2, pack4];

describe('computeCheckout · cheapest combination', () => {
  it('3 classes with packs of 2 and 4 → 2 + 1 for $ 89.000, offering the 4-pack for $ 21.000 more', () => {
    const result = computeCheckout({ classCount: 3, credits: 0, options: all });
    expect(result.recommended).toEqual({
      lines: [
        { optionId: 'p2', kind: 'pack', quantity: 2, count: 1 },
        { optionId: 's', kind: 'single', quantity: 1, count: 1 },
      ],
      total: 89000,
      credits: 3,
    });
    expect(result.upgrade?.extraArs).toBe(21000);
    expect(result.upgrade?.plan).toEqual({
      lines: [{ optionId: 'p4', kind: 'pack', quantity: 4, count: 1 }],
      total: 110000,
      credits: 4,
    });
  });

  it('one class costs the single price', () => {
    const result = computeCheckout({ classCount: 1, credits: 0, options: all });
    expect(result.recommended?.total).toBe(30000);
    expect(result.recommended?.credits).toBe(1);
  });

  it('buys a bigger pack when it is cheaper than the exact combination', () => {
    const cheap4 = { ...pack4, priceArs: 70000 };
    const result = computeCheckout({ classCount: 3, credits: 0, options: [single, pack2, cheap4] });
    expect(result.recommended).toEqual({
      lines: [{ optionId: 'p4', kind: 'pack', quantity: 4, count: 1 }],
      total: 70000,
      credits: 4,
    });
    // Nothing bigger to offer.
    expect(result.upgrade).toBeNull();
  });

  it('repeats a pack when that is the cheapest way (5 classes → 4 + 1)', () => {
    const result = computeCheckout({ classCount: 5, credits: 0, options: all });
    expect(result.recommended?.total).toBe(140000);
    expect(describePlanLines(result.recommended?.lines ?? [], CLASE)).toBe('pack de 4 + 1 clase');
  });

  it('stacks the same pack more than once (8 classes with only a 4-pack and singles)', () => {
    const result = computeCheckout({ classCount: 8, credits: 0, options: [single, pack4] });
    expect(result.recommended?.lines).toEqual([
      { optionId: 'p4', kind: 'pack', quantity: 4, count: 2 },
    ]);
    expect(result.recommended?.total).toBe(220000);
  });

  it('with only packs, buys the smallest pack that covers the classes', () => {
    const result = computeCheckout({ classCount: 3, credits: 0, options: [pack2, pack4] });
    expect(result.recommended?.total).toBe(110000);
    expect(result.recommended?.credits).toBe(4);
  });

  it('with only the single class, pays one per class', () => {
    const result = computeCheckout({ classCount: 3, credits: 0, options: [single] });
    expect(result.recommended?.total).toBe(90000);
    expect(result.upgrade).toBeNull();
  });

  it('on a price tie prefers fewer items, then fewer leftover credits', () => {
    const tiedPack = { ...pack2, priceArs: 60000 }; // same as two singles
    const result = computeCheckout({ classCount: 2, credits: 0, options: [single, tiedPack] });
    expect(result.recommended?.lines).toEqual([
      { optionId: 'p2', kind: 'pack', quantity: 2, count: 1 },
    ]);
    // Same price for 3 singles-equivalents but a 4-pack at the same total as a 3-pack: keep the smaller.
    const p3 = { id: 'p3', kind: 'pack' as const, quantity: 3, priceArs: 80000 };
    const p4 = { id: 'p4b', kind: 'pack' as const, quantity: 4, priceArs: 80000 };
    expect(
      computeCheckout({ classCount: 3, credits: 0, options: [p3, p4] }).recommended?.credits,
    ).toBe(3);
  });

  it('has no plan without any price', () => {
    const result = computeCheckout({ classCount: 2, credits: 0, options: [] });
    expect(result.recommended).toBeNull();
    expect(result.upgrade).toBeNull();
    expect(result.toBuy).toBe(2);
  });
});

describe('computeCheckout · existing credits', () => {
  it('spends credits first and only pays what is missing', () => {
    const result = computeCheckout({ classCount: 3, credits: 1, options: all });
    expect(result.creditsUsed).toBe(1);
    expect(result.toBuy).toBe(2);
    expect(result.recommended?.total).toBe(59000);
  });

  it('pays nothing when the credits are enough', () => {
    const result = computeCheckout({ classCount: 2, credits: 5, options: all });
    expect(result).toEqual({
      creditsUsed: 2,
      toBuy: 0,
      recommended: null,
      upgrade: null,
      specials: [],
    });
  });

  it('pays nothing when there are no classes', () => {
    expect(computeCheckout({ classCount: 0, credits: 0, options: all }).toBuy).toBe(0);
  });

  it('ignores negative or fractional inputs', () => {
    const result = computeCheckout({ classCount: 2.9, credits: -3, options: all });
    expect(result.creditsUsed).toBe(0);
    expect(result.toBuy).toBe(2);
  });
});

describe('computeCheckout · special packs', () => {
  const promo: PricedOption = {
    id: 'promo',
    kind: 'pack',
    quantity: 4,
    priceArs: 60000,
    name: 'Promo verano',
    isSpecial: true,
    conditions: 'Válido de lunes a viernes',
  };

  it('keeps special packs out of the automatic total and the upgrade', () => {
    // Cheaper than the common 4-pack, yet never chosen on its own.
    const result = computeCheckout({ classCount: 4, credits: 0, options: [...all, promo] });
    expect(result.recommended?.lines).toEqual([
      { optionId: 'p4', kind: 'pack', quantity: 4, count: 1 },
    ]);
    expect(result.recommended?.total).toBe(110000);
    expect(result.upgrade).toBeNull();
  });

  it('offers each special pack apart, sized to cover the missing classes', () => {
    const result = computeCheckout({ classCount: 6, credits: 0, options: [...all, promo] });
    expect(result.specials).toHaveLength(1);
    expect(result.specials[0]?.plan).toEqual({
      lines: [{ optionId: 'promo', kind: 'pack', quantity: 4, count: 2, name: 'Promo verano' }],
      total: 120000,
      credits: 8,
    });
  });

  it('works with only special packs: nothing recommended, but they can be picked', () => {
    const result = computeCheckout({ classCount: 2, credits: 0, options: [promo] });
    expect(result.recommended).toBeNull();
    expect(result.specials[0]?.plan.total).toBe(60000);
  });

  it('names a special pack in the text', () => {
    expect(
      describePlanLines([{ kind: 'pack', quantity: 4, count: 1, name: 'Promo verano' }], CLASE),
    ).toBe('Promo verano');
    expect(
      describePlanLines([{ kind: 'pack', quantity: 4, count: 2, name: 'Promo verano' }], CLASE),
    ).toBe('2 × Promo verano');
  });
});

describe('texts', () => {
  it('describes a purchase', () => {
    expect(
      describePlanLines(
        [
          { kind: 'pack', quantity: 2, count: 1 },
          { kind: 'single', quantity: 1, count: 1 },
        ],
        CLASE,
      ),
    ).toBe('pack de 2 + 1 clase');
    expect(describePlanLines([{ kind: 'pack', quantity: 4, count: 2 }], CLASE)).toBe(
      '2 packs de 4',
    );
    expect(describePlanLines([{ kind: 'single', quantity: 1, count: 3 }], CLASE)).toBe('3 clases');
  });

  it('labels an upgrade', () => {
    const plan = { lines: [], total: 110000, credits: 4 };
    expect(upgradeLabel({ plan, extraArs: 21000 }, CLASE)).toBe('Por $ 21.000 más llevás 4 clases');
    expect(upgradeLabel({ plan, extraArs: 0 }, CLASE)).toBe('Llevás 4 clases al mismo precio');
  });

  it('writes the payment notice with the classes and the total', () => {
    const message = buildPaymentNotice({
      word: CLASE,
      studentName: 'Ana',
      total: 89000,
      lines: [
        { kind: 'pack', quantity: 2, count: 1 },
        { kind: 'single', quantity: 1, count: 1 },
      ],
      classes: [{ title: 'Yoga', startsAt: '2026-12-14T21:00:00Z' }],
    });
    expect(message).toContain('soy Ana');
    expect(message).toContain(
      'Te transferí $ 89.000 por pack de 2 + 1 clase. Te paso el comprobante.',
    );
    // Some ICU versions put a comma after the weekday.
    expect(message).toMatch(/• Yoga, lun,? 14 dic 18:00/);
  });

  it('writes the pending-payment notice for a booking and for a credit purchase', () => {
    const lines = [{ kind: 'pack' as const, quantity: 4, count: 1 }];
    const booking = { classes: [{}], totalArs: 110000, lines };
    expect(pendingPaymentTitle({ ...booking, word: CLASE })).toBe('Pago pendiente: $ 110.000');
    expect(pendingPaymentHint(booking)).toBe(
      'Tu lugar está guardado hasta que el comercio confirme.',
    );
    const purchase = { classes: [], totalArs: 110000, lines };
    expect(pendingPaymentTitle({ ...purchase, word: CLASE })).toBe(
      'Compra pendiente: $ 110.000 · pack de 4',
    );
    expect(pendingPaymentHint(purchase)).toBe('Los créditos se suman cuando el comercio confirme.');
  });

  it('builds a wa.me link with the text encoded', () => {
    expect(whatsappUrl('5491155551234', 'Hola & chau')).toBe(
      'https://wa.me/5491155551234?text=Hola%20%26%20chau',
    );
  });
});

describe('buying without booking', () => {
  const couple: PricedOption = {
    id: 'c',
    kind: 'pack',
    quantity: 2,
    priceArs: 50000,
    name: 'Pack Pareja',
    isSpecial: true,
  };

  it('names an option by its kind, or by its own name when special', () => {
    expect(describeOption(single, CLASE)).toBe('1 clase');
    expect(describeOption(pack4, CLASE)).toBe('pack de 4');
    expect(describeOption(couple, CLASE)).toBe('Pack Pareja');
  });

  it('splits common and special options and drops unpriced ones', () => {
    const free: PricedOption = { id: 'f', kind: 'pack', quantity: 3, priceArs: 0 };
    const { common, specials } = purchasableOptions([single, free, couple, pack4]);
    expect(common).toEqual([single, pack4]);
    expect(specials).toEqual([couple]);
  });

  it('shows the classes a one-person pack includes and its saving against the single class', () => {
    expect(purchaseChoiceText(pack4, all, CLASE)).toEqual({
      detail: '$ 110.000 · 4 clases',
      notes: ['$ 27.500 por clase · ahorrás 8 % ($ 2.500 menos por clase)'],
    });
    expect(purchaseChoiceText(single, all, CLASE)).toEqual({
      detail: '$ 30.000 · una sola clase',
      notes: [],
    });
  });

  it('spells out classes × people in a couple pack, with its conditions', () => {
    const fourForTwo: PricedOption = {
      ...couple,
      quantity: 4,
      priceArs: 200000,
      peoplePerClass: 2,
      conditions: 'Solo de noche',
    };
    expect(purchaseChoiceText(fourForTwo, [single, fourForTwo], CLASE)).toEqual({
      detail: '$ 200.000 · 4 clases × 2 personas = 8 clases',
      notes: [
        '$ 25.000 por clase por persona · ahorrás 17 % ($ 5.000 menos por clase)',
        'Condiciones: Solo de noche',
      ],
    });
  });

  it('shows no saving when there is no single class to compare with', () => {
    expect(purchaseChoiceText(pack4, [pack4], CLASE).notes).toEqual(['$ 27.500 por clase']);
  });

  it('writes the payment notice without a class list when there are no classes', () => {
    const message = buildPaymentNotice({
      word: CLASE,
      studentName: 'Ana',
      total: 110000,
      lines: [{ kind: 'pack', quantity: 4, count: 1 }],
      classes: [],
    });
    expect(message).toContain('soy Ana');
    expect(message).not.toContain('Clases que reservé');
  });
});
