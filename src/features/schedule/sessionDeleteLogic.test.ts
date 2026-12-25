import type { CalendarSession } from './calendarLogic';
import {
  canOfferDelete,
  deleteSessionErrorMessage,
  firstDeleteStep,
  isDeleteStep,
  placesLabel,
  thisClassDeleteBlocker,
  thisClassDeleteStep,
} from './sessionDeleteLogic';

const CLASE = { singular: 'clase', plural: 'clases', gender: 'f' } as const;

const weekly: CalendarSession = {
  id: 's1',
  templateId: 't1',
  title: 'Alfarería',
  startsAt: '2026-12-14T21:30:00Z',
  endsAt: '2026-12-14T22:30:00Z',
  capacity: 8,
  booked: 0,
  attendees: [],
  status: 'scheduled',
  rescheduled: false,
};
const loose: CalendarSession = { ...weekly, templateId: null };

describe('delete steps', () => {
  it('a class without bookings is deleted after a confirmation', () => {
    expect(thisClassDeleteStep(weekly)).toBe('confirm-delete-session');
  });

  it('a class with bookings offers to cancel it instead', () => {
    expect(thisClassDeleteStep({ ...weekly, booked: 2 })).toBe('offer-cancel');
  });

  it('a weekly class asks for the scope first', () => {
    expect(firstDeleteStep(weekly)).toBe('delete-scope');
  });

  it('a loose class goes straight to "only this class"', () => {
    expect(firstDeleteStep(loose)).toBe('confirm-delete-session');
    expect(firstDeleteStep({ ...loose, booked: 1 })).toBe('offer-cancel');
  });
});

it('isDeleteStep tells the delete steps from the rest of the panel', () => {
  expect(isDeleteStep('offer-cancel')).toBe(true);
  expect(isDeleteStep('confirm-delete-schedule')).toBe(true);
  expect(isDeleteStep('detail')).toBe(false);
});

describe('what can be deleted', () => {
  it('a started class cannot be deleted on its own', () => {
    expect(thisClassDeleteBlocker(true, CLASE)).toMatch(/ya empezó/);
    expect(thisClassDeleteBlocker(false, CLASE)).toBeNull();
  });

  it('hides the trash only for a started class without a schedule', () => {
    expect(canOfferDelete(loose, true)).toBe(false);
    expect(canOfferDelete(loose, false)).toBe(true);
    expect(canOfferDelete(weekly, true)).toBe(true);
  });
});

describe('texts', () => {
  it('counts places in singular and plural', () => {
    expect(placesLabel(1)).toBe('1 lugar reservado');
    expect(placesLabel(3)).toBe('3 lugares reservados');
  });

  it('translates known server errors and leaves the rest unknown', () => {
    expect(deleteSessionErrorMessage(new Error('session_has_bookings'), CLASE)).toMatch(/reservas/);
    expect(deleteSessionErrorMessage(new Error('session_started'), CLASE)).toMatch(/ya empezó/);
    expect(deleteSessionErrorMessage(new Error('boom'), CLASE)).toBeNull();
    expect(deleteSessionErrorMessage('nope', CLASE)).toBeNull();
  });
});
