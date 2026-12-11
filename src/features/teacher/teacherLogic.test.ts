import {
  creditsLabel,
  describeTeacherError,
  rosterStatusLabels,
  validateAdjustment,
  validatePack,
} from './teacherLogic';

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

describe('validateAdjustment', () => {
  it('accepts signed numbers with a reason', () => {
    expect(validateAdjustment({ delta: '-2', note: ' Faltó ' }).value).toEqual({
      delta: -2,
      note: 'Faltó',
    });
    expect(validateAdjustment({ delta: '+3', note: 'Regalo' }).value?.delta).toBe(3);
  });

  it('requires a non-zero number and a reason', () => {
    expect(validateAdjustment({ delta: '0', note: 'x' }).errors.delta).toBeDefined();
    expect(validateAdjustment({ delta: '', note: 'x' }).errors.delta).toBeDefined();
    expect(validateAdjustment({ delta: '2', note: '   ' }).errors.note).toBeDefined();
  });
});

describe('describeTeacherError', () => {
  it('maps known codes and falls back', () => {
    expect(describeTeacherError(new Error('insufficient_credits'))).toMatch(/no tiene tantos/i);
    expect(describeTeacherError(new Error('boom'))).toMatch(/probá de nuevo/i);
    expect(describeTeacherError('x')).toMatch(/probá de nuevo/i);
  });
});

describe('creditsLabel', () => {
  it('pluralizes', () => {
    expect(creditsLabel(1)).toBe('1 crédito');
    expect(creditsLabel(0)).toBe('0 créditos');
  });
});
