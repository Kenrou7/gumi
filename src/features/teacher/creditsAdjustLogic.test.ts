import {
  adjustSign,
  beforeAfter,
  deltaSummary,
  newExpiryText,
  nextExpiryText,
  stepDelta,
  submitLabel,
  validateAdjustment,
} from './creditsAdjustLogic';

const TZ = 'America/Argentina/Buenos_Aires';

describe('stepDelta', () => {
  it('crosses 0 in both directions', () => {
    expect(stepDelta(0, 1, 5)).toBe(1);
    expect(stepDelta(0, -1, 5)).toBe(-1);
    expect(stepDelta(1, -1, 5)).toBe(0);
    expect(stepDelta(-1, 1, 5)).toBe(0);
  });

  it('never goes below minus the balance', () => {
    expect(stepDelta(-5, -1, 5)).toBe(-5);
  });

  it('with no credits it can only go up', () => {
    expect(stepDelta(0, -1, 0)).toBe(0);
    expect(stepDelta(0, 1, 0)).toBe(1);
  });

  it('stops at the maximum', () => {
    expect(stepDelta(500, 1, 5)).toBe(500);
  });
});

describe('adjustSign and texts', () => {
  it('names the direction', () => {
    expect(adjustSign(3)).toBe('add');
    expect(adjustSign(-2)).toBe('remove');
    expect(adjustSign(0)).toBe('none');
  });

  it('shows before → after', () => {
    expect(beforeAfter(5, 3)).toEqual({ before: 'Tiene 5', after: 'Va a tener 8' });
    expect(beforeAfter(5, -2)).toEqual({ before: 'Tiene 5', after: 'Va a tener 3' });
  });

  it('summarises the change and labels the button with verb and quantity', () => {
    expect(deltaSummary(3)).toBe('Sumás 3');
    expect(deltaSummary(-2)).toBe('Quitás 2');
    expect(deltaSummary(0)).toBe('Sin cambios');
    expect(submitLabel(3)).toBe('Sumar 3 créditos');
    expect(submitLabel(1)).toBe('Sumar 1 crédito');
    expect(submitLabel(-2)).toBe('Quitar 2 créditos');
  });
});

describe('expiry texts', () => {
  it('shows the next expiry of the balance', () => {
    expect(nextExpiryText(2, '2027-01-15T15:00:00Z', TZ)).toBe('Vencen el 15/1');
  });

  it('says there are no valid credits without balance or date', () => {
    expect(nextExpiryText(0, '2027-01-15T15:00:00Z', TZ)).toBe('Sin créditos vigentes');
    expect(nextExpiryText(2, null, TZ)).toBe('Sin créditos vigentes');
  });

  it('computes the date the new credits expire', () => {
    expect(newExpiryText('30', new Date('2026-12-27T15:00:00Z'), TZ)).toBe('Vencen el 26/1');
  });

  it.each(['', 'abc', '0', '9999'])('has no date for days=%s', (days) => {
    expect(newExpiryText(days, new Date('2026-12-27T15:00:00Z'), TZ)).toBe('');
  });
});

describe('validateAdjustment', () => {
  it('adding needs days, the reason is optional', () => {
    expect(validateAdjustment({ delta: 4, days: '30', note: '  ' }, 2).value).toEqual({
      delta: 4,
      note: '',
      days: 30,
    });
  });

  it.each(['0', '', 'abc', '1.5', '9999'])('adding rejects days=%s', (days) => {
    const result = validateAdjustment({ delta: 1, days, note: '' }, 0);
    expect(result.value).toBeUndefined();
    expect(result.errors.days).toBeDefined();
  });

  it('removing ignores the days and sends a negative delta with the trimmed reason', () => {
    expect(validateAdjustment({ delta: -2, days: 'abc', note: ' Faltó ' }, 3).value).toEqual({
      delta: -2,
      note: 'Faltó',
      days: 30,
    });
  });

  it('removing requires a reason', () => {
    expect(validateAdjustment({ delta: -1, days: '30', note: '  ' }, 3).errors.note).toBeDefined();
  });

  it('does not remove more than the balance, but exactly the balance is fine', () => {
    const over = validateAdjustment({ delta: -4, days: '30', note: 'x' }, 3);
    expect(over.value).toBeUndefined();
    expect(over.errors.delta).toMatch(/3 créditos/);
    expect(validateAdjustment({ delta: -3, days: '30', note: 'x' }, 3).value?.delta).toBe(-3);
  });

  it('rejects a change of 0', () => {
    expect(validateAdjustment({ delta: 0, days: '30', note: 'x' }, 3).errors.delta).toBeDefined();
  });
});
