import {
  draftToInput,
  formatDuration,
  validateSchedulingRules,
  validateService,
} from './serviceLogic';

describe('formatDuration', () => {
  it.each([
    [45, '45 min'],
    [60, '1 h'],
    [90, '1 h 30 min'],
    [120, '2 h'],
  ])('%i minutes reads "%s"', (minutes, text) => {
    expect(formatDuration(minutes)).toBe(text);
  });
});

describe('validateService', () => {
  const ok = { name: 'Alfarería inicial', durationMinutes: '90', price: '55000' };

  it('accepts a complete service', () => {
    expect(validateService(ok)).toEqual({});
  });

  it('asks for a name, and caps it at 60 characters', () => {
    expect(validateService({ ...ok, name: '   ' }).name).toBeDefined();
    expect(validateService({ ...ok, name: 'a'.repeat(61) }).name).toBeDefined();
    expect(validateService({ ...ok, name: 'a'.repeat(60) }).name).toBeUndefined();
  });

  it.each(['', '0', '4', '37', '485', '9999'])('rejects the duration "%s"', (durationMinutes) => {
    expect(validateService({ ...ok, durationMinutes }).durationMinutes).toBeDefined();
  });

  it.each(['5', '15', '480'])('accepts the duration "%s"', (durationMinutes) => {
    expect(validateService({ ...ok, durationMinutes }).durationMinutes).toBeUndefined();
  });

  it('rejects an empty or zero price', () => {
    expect(validateService({ ...ok, price: '' }).price).toBeDefined();
    expect(validateService({ ...ok, price: '0' }).price).toBeDefined();
  });
});

describe('draftToInput', () => {
  it('trims the name and turns the numbers into numbers', () => {
    expect(draftToInput({ name: ' Torno ', durationMinutes: '60', price: '65.000' })).toEqual({
      name: 'Torno',
      durationMinutes: 60,
      priceArs: 65000,
    });
  });
});

describe('validateSchedulingRules', () => {
  it('accepts 0 (no preparation) up to 120 minutes', () => {
    expect(validateSchedulingRules({ prepMinutes: 0 })).toEqual({});
    expect(validateSchedulingRules({ prepMinutes: 15 })).toEqual({});
    expect(validateSchedulingRules({ prepMinutes: 120 })).toEqual({});
  });

  it.each([-5, 3, 12, 121, 125, Number.NaN])('rejects the preparation %s', (prepMinutes) => {
    expect(validateSchedulingRules({ prepMinutes }).prepMinutes).toBeDefined();
  });
});
