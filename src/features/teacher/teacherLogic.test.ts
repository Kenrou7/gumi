import {
  addCreditsMessage,
  approvalOptions,
  approvalSummary,
  balanceLabel,
  defaultApproval,
  creditsLabel,
  describeTeacherError,
  rosterStatusLabels,
  removalConfirmation,
  stepQuantity,
  validateAddCredits,
  validatePack,
  validateRemoveCredits,
} from './teacherLogic';

const CLASE = { singular: 'clase', plural: 'clases', gender: 'f' } as const;

describe('rosterStatusLabels', () => {
  it('marks pending, confirmed and over-capacity bookings', () => {
    const entries = [
      { status: 'confirmed' as const },
      { status: 'pending' as const },
      { status: 'confirmed' as const },
      { status: 'confirmed' as const },
    ];
    expect(rosterStatusLabels(entries, 2)).toEqual([
      'Confirmada',
      'Pendiente de pack',
      'Confirmada',
      'Sobrecupo',
    ]);
  });

  it('shows attendance over the over-capacity mark', () => {
    const entries = [{ status: 'attended' as const }, { status: 'no_show' as const }];
    expect(rosterStatusLabels(entries, 1)).toEqual(['Presente', 'Ausente']);
  });
});

describe('validatePack', () => {
  it('accepts a quantity and days', () => {
    expect(validatePack({ quantity: '8', days: '30' }).value).toEqual({ quantity: 8, days: 30 });
  });

  it.each([
    ['0', '30', 'quantity'],
    ['abc', '30', 'quantity'],
    ['2.5', '30', 'quantity'],
    ['-1', '30', 'quantity'],
    ['4', '0', 'days'],
    ['4', '', 'days'],
  ])('rejects quantity=%s days=%s', (quantity, days, field) => {
    const result = validatePack({ quantity, days });
    expect(result.value).toBeUndefined();
    expect(result.errors).toHaveProperty(field);
  });
});

describe('stepQuantity', () => {
  it('never goes below 1 or above the max', () => {
    expect(stepQuantity(1, -1, 5)).toBe(1);
    expect(stepQuantity(5, 1, 5)).toBe(5);
    expect(stepQuantity(2, 1, 5)).toBe(3);
    expect(stepQuantity(1, 1, 0)).toBe(1);
  });
});

describe('validateAddCredits', () => {
  it('accepts a quantity with days and no reason', () => {
    expect(validateAddCredits({ quantity: 4, days: '30', note: '  ' }).value).toEqual({
      adjustment: { delta: 4, note: '' },
      days: 30,
    });
  });

  it.each(['0', '', 'abc', '1.5', '9999'])('rejects days=%s', (days) => {
    const result = validateAddCredits({ quantity: 1, days, note: '' });
    expect(result.value).toBeUndefined();
    expect(result.errors.days).toBeDefined();
  });
});

describe('validateRemoveCredits', () => {
  it('sends a negative delta with the trimmed reason', () => {
    expect(validateRemoveCredits({ quantity: 2, note: ' Faltó ' }, 3).value).toEqual({
      delta: -2,
      note: 'Faltó',
    });
  });

  it('requires a reason', () => {
    expect(validateRemoveCredits({ quantity: 1, note: '  ' }, 3).errors.note).toBeDefined();
  });

  it('does not remove more than the balance', () => {
    const result = validateRemoveCredits({ quantity: 4, note: 'x' }, 3);
    expect(result.value).toBeUndefined();
    expect(result.errors.quantity).toMatch(/3 créditos/);
    expect(validateRemoveCredits({ quantity: 1, note: 'x' }, 0).errors.quantity).toBeDefined();
  });

  it('allows removing exactly the balance', () => {
    expect(validateRemoveCredits({ quantity: 3, note: 'x' }, 3).value?.delta).toBe(-3);
  });
});

describe('removalConfirmation', () => {
  it('names the student and what is left', () => {
    expect(removalConfirmation('Ana', 2, 3)).toBe('¿Quitarle 2 créditos a Ana? Le queda 1.');
    expect(removalConfirmation('Ana', 1, 4)).toBe('¿Quitarle 1 crédito a Ana? Le quedan 3.');
    expect(removalConfirmation('Ana', 3, 3)).toBe('¿Quitarle 3 créditos a Ana? Le quedan 0.');
  });
});

describe('describeTeacherError', () => {
  it('maps known codes and falls back', () => {
    expect(describeTeacherError(new Error('insufficient_credits'), CLASE)).toMatch(
      /no tiene tantos/i,
    );
    expect(describeTeacherError(new Error('boom'), CLASE)).toMatch(/probá de nuevo/i);
    expect(describeTeacherError('x', CLASE)).toMatch(/probá de nuevo/i);
  });
});

describe('creditsLabel', () => {
  it('pluralizes', () => {
    expect(creditsLabel(1)).toBe('1 crédito');
    expect(creditsLabel(0)).toBe('0 créditos');
  });
});

describe('approvalOptions', () => {
  const price = (over: object) => ({
    id: 'x',
    kind: 'pack' as const,
    quantity: 4,
    priceArs: 110000,
    validityDays: 60,
    active: true,
    name: 'Pack de 4',
    peoplePerClass: 1,
    ...over,
  });
  const fmt = (n: number) => `$${n}`;

  it('puts the single class first and skips inactive prices', () => {
    const options = approvalOptions(
      [
        price({ id: 'p4' }),
        price({ id: 'off', active: false }),
        price({
          id: 's',
          kind: 'single',
          quantity: 1,
          priceArs: 30000,
          validityDays: null,
          name: 'Clase suelta',
        }),
      ],
      fmt,
    );
    expect(options.map((o) => o.id)).toEqual(['s', 'p4']);
    expect(options[0]).toMatchObject({ label: 'Clase suelta $30000', quantity: 1, days: 30 });
    expect(options[1]).toMatchObject({ label: 'Pack de 4 $110000', quantity: 4, days: 60 });
  });

  it('labels each option with its own name', () => {
    const [option] = approvalOptions([price({ id: 'promo', name: 'Promo verano' })], fmt);
    expect(option?.label).toBe('Promo verano $110000');
  });

  it('carries the people per class of a couple pack', () => {
    const [option] = approvalOptions([price({ id: 'pair', peoplePerClass: 2 })], fmt);
    expect(option).toMatchObject({ people: 2 });
    expect(defaultApproval([])).toMatchObject({ people: 1 });
  });

  it('defaults to the first option, or 1 credit for 30 days without prices', () => {
    const options = approvalOptions([price({ id: 'p4' })], fmt);
    expect(defaultApproval(options).id).toBe('p4');
    expect(defaultApproval([])).toMatchObject({ quantity: 1, days: 30 });
  });
});

describe('approvalSummary and balanceLabel', () => {
  it('words what approving loads', () => {
    expect(approvalSummary({ quantity: 1, days: 30 }, CLASE)).toBe(
      'Al aprobar le cargás 1 crédito (vence en 30 días) y se confirma esta clase.',
    );
    expect(approvalSummary({ quantity: 4, days: 1 }, CLASE)).toContain(
      '4 créditos (vence en 1 día)',
    );
  });

  it('shows the balance', () => {
    expect(balanceLabel(0)).toBe('Tiene 0 créditos');
    expect(balanceLabel(1)).toBe('Tiene 1 crédito');
  });
});

describe('addCreditsMessage', () => {
  it('only reports the credits when nothing was confirmed', () => {
    expect(addCreditsMessage('Ana', 1, [])).toBe('Sumaste 1 crédito a Ana.');
  });

  it('lists the bookings that got confirmed', () => {
    expect(addCreditsMessage('Ana', 4, ['jue 8 ene 18:00', 'sáb 10 ene 10:00'])).toBe(
      'Sumaste 4 créditos a Ana. Se confirmaron 2 reservas pendientes (jue 8 ene 18:00, sáb 10 ene 10:00).',
    );
    expect(addCreditsMessage('Ana', 1, ['jue 8 ene 18:00'])).toContain('Se confirmó 1 reserva');
  });
});
