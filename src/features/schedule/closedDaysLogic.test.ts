import { DEFAULT_BOOKABLE, DEFAULT_BOOKER } from '@/features/vocabulary/vocabulary';

import {
  closeErrorMessage,
  closedPeriodOn,
  deleteWarning,
  draftRange,
  periodLabel,
  previewMessage,
  validateCloseDraft,
  wallDayIso,
} from './closedDaysLogic';

const TODAY = '2026-12-25';
const draft = (from: string, to = '', reason = '') => ({ from, to, reason });

describe('draftRange', () => {
  it('uses the same day when "Hasta" is empty (a holiday)', () => {
    expect(draftRange(draft('2026-12-25'))).toEqual({ from: '2026-12-25', to: '2026-12-25' });
    expect(draftRange(draft('2026-12-25', '2026-12-31'))).toEqual({
      from: '2026-12-25',
      to: '2026-12-31',
    });
  });
  it('is null while no start day is picked', () => {
    expect(draftRange(draft(''))).toBeNull();
  });
});

describe('validateCloseDraft', () => {
  it('accepts today, a range and a single day', () => {
    expect(validateCloseDraft(draft('2026-12-25'), TODAY)).toEqual({});
    expect(validateCloseDraft(draft('2026-12-26', '2027-01-10', 'Vacaciones'), TODAY)).toEqual({});
  });
  it('rejects a missing or past start and a range that ends before it starts', () => {
    expect(validateCloseDraft(draft(''), TODAY).from).toMatch(/Elegí/);
    expect(validateCloseDraft(draft('2026-12-24'), TODAY).from).toMatch(/ya pasaron/);
    expect(validateCloseDraft(draft('2026-12-30', '2026-12-28'), TODAY).to).toMatch(/mismo día/);
  });
  it('limits the range to a year and the reason to 60 letters', () => {
    expect(validateCloseDraft(draft('2026-12-26', '2027-12-27'), TODAY).to).toMatch(/un año/);
    expect(validateCloseDraft(draft('2026-12-26', '', 'x'.repeat(61)), TODAY).reason).toBeDefined();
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

describe('wallDayIso', () => {
  it('writes the wall-clock fields as a padded day', () => {
    expect(wallDayIso(new Date(2027, 0, 4, 23, 30))).toBe('2027-01-04');
  });
});

describe('deleteWarning', () => {
  it('uses the shop word, never a fixed "clases"', () => {
    expect(deleteWarning(DEFAULT_BOOKABLE)).toMatch(/^Turnos de esos días/);
    const sesiones = { singular: 'sesión', plural: 'sesiones', gender: 'f' } as const;
    expect(deleteWarning(sesiones)).toMatch(/^Sesiones de esos días/);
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
