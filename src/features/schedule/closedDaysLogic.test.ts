import { DEFAULT_BOOKABLE, DEFAULT_BOOKER } from '@/features/vocabulary/vocabulary';

import {
  closeErrorMessage,
  closedPeriodOn,
  draftRange,
  formatDay,
  parseDay,
  periodLabel,
  previewMessage,
  validateCloseDraft,
} from './closedDaysLogic';

const TODAY = '2026-12-25';
const draft = (from: string, to = '', reason = '') => ({ from, to, reason });

describe('parseDay / formatDay', () => {
  it('reads a real date and writes it back', () => {
    expect(parseDay('24/12/2026')).toBe('2026-12-24');
    expect(parseDay(' 1/2/2027 ')).toBe('2027-02-01');
    expect(formatDay('2026-12-24')).toBe('24/12/2026');
  });
  it('rejects dates that do not exist or are malformed', () => {
    expect(parseDay('31/02/2027')).toBeNull();
    expect(parseDay('2026-12-24')).toBeNull();
    expect(parseDay('')).toBeNull();
  });
});

describe('draftRange', () => {
  it('uses the same day when "Hasta" is empty (a holiday)', () => {
    expect(draftRange(draft('25/12/2026'))).toEqual({ from: '2026-12-25', to: '2026-12-25' });
  });
  it('is null when a date is invalid', () => {
    expect(draftRange(draft('25/12/2026', '99/99/2026'))).toBeNull();
  });
});

describe('validateCloseDraft', () => {
  it('accepts today, a range and a single day', () => {
    expect(validateCloseDraft(draft('25/12/2026'), TODAY)).toEqual({});
    expect(validateCloseDraft(draft('26/12/2026', '10/01/2027', 'Vacaciones'), TODAY)).toEqual({});
  });
  it('rejects past days, bad formats and a range that ends before it starts', () => {
    expect(validateCloseDraft(draft('24/12/2026'), TODAY).from).toMatch(/ya pasaron/);
    expect(validateCloseDraft(draft('hoy'), TODAY).from).toMatch(/formato/);
    expect(validateCloseDraft(draft('30/12/2026', '28/12/2026'), TODAY).to).toMatch(/mismo día/);
    expect(validateCloseDraft(draft('30/12/2026', 'x'), TODAY).to).toMatch(/formato/);
  });
  it('limits the range to a year and the reason to 60 letters', () => {
    expect(validateCloseDraft(draft('26/12/2026', '27/12/2027'), TODAY).to).toMatch(/un año/);
    expect(validateCloseDraft(draft('26/12/2026', '', 'x'.repeat(61)), TODAY).reason).toBeDefined();
  });
});

describe('periods', () => {
  const period = { id: 'a', fromDay: '2026-12-28', toDay: '2027-01-04', reason: 'Vacaciones' };
  it('finds the period that covers a day, bounds included', () => {
    expect(closedPeriodOn([period], '2026-12-28')?.id).toBe('a');
    expect(closedPeriodOn([period], '2027-01-04')?.id).toBe('a');
    expect(closedPeriodOn([period], '2027-01-05')).toBeUndefined();
  });
  it('labels one day and a range', () => {
    expect(periodLabel({ fromDay: '2026-12-25', toDay: '2026-12-25' })).toBe('25/12/2026');
    expect(periodLabel(period)).toBe('28/12/2026 al 04/01/2027');
  });
});

describe('previewMessage', () => {
  it('counts classes and bookings with the shop words', () => {
    expect(previewMessage({ sessions: 3, bookings: 5 }, DEFAULT_BOOKABLE, DEFAULT_BOOKER)).toBe(
      '3 turnos se cancelan. 5 reservas de clientes: les devolvemos los créditos que ya gastaron.',
    );
    expect(previewMessage({ sessions: 1, bookings: 1 }, DEFAULT_BOOKABLE, DEFAULT_BOOKER)).toMatch(
      /^1 turno se cancela\. 1 reserva de clientes/,
    );
  });
  it('says so when nobody booked or there is nothing to cancel', () => {
    expect(previewMessage({ sessions: 2, bookings: 0 }, DEFAULT_BOOKABLE, DEFAULT_BOOKER)).toMatch(
      /Nadie tiene reservas/,
    );
    expect(previewMessage({ sessions: 0, bookings: 0 }, DEFAULT_BOOKABLE, DEFAULT_BOOKER)).toMatch(
      /No hay turnos/,
    );
  });
});

describe('closeErrorMessage', () => {
  it('translates known errors only', () => {
    expect(closeErrorMessage(new Error('overlaps_existing'))).toMatch(/se pisan/);
    expect(closeErrorMessage(new Error('boom'))).toBeNull();
  });
});
