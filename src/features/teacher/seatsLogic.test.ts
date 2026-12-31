import { specialDetail } from '@/features/checkout/checkoutLogic';
import { toSavedLine } from '@/features/checkout/checkoutApi';

import { bookingWho, rosterStatusLabels, seatsLabel } from './teacherLogic';

const CLASE = { singular: 'clase', plural: 'clases', gender: 'f' } as const;

describe('bookingWho / seatsLabel', () => {
  it('shows just the name when going alone', () => {
    expect(bookingWho('Ana P.', 1, null)).toBe('Ana P.');
    expect(seatsLabel(1)).toBeNull();
  });
  it('shows "Ana P. + Juan" and the places for a couple', () => {
    expect(bookingWho('Ana P.', 2, 'Juan')).toBe('Ana P. + Juan');
    expect(seatsLabel(2)).toBe('2 lugares');
  });
  it('counts the extra people when the companion has no name', () => {
    expect(bookingWho('Ana P.', 3, null)).toBe('Ana P. + 2 más');
  });
});

describe('rosterStatusLabels with several places', () => {
  it('counts places, so the booking that overflows the capacity is the over-capacity one', () => {
    const labels = rosterStatusLabels(
      [
        { status: 'confirmed', seats: 2 },
        { status: 'confirmed', seats: 2 },
        { status: 'confirmed', seats: 1 },
      ],
      4,
    );
    expect(labels).toEqual(['Confirmada', 'Confirmada', 'Sobrecupo']);
  });
});

describe('special pack for several people', () => {
  it('lists the people per class and the conditions', () => {
    const option = { id: 'p', kind: 'pack' as const, quantity: 4, priceArs: 1, peoplePerClass: 2 };
    expect(specialDetail(option, CLASE)).toBe('2 personas por clase');
    expect(specialDetail({ ...option, conditions: 'Solo de noche' }, CLASE)).toBe(
      '2 personas por clase · Condiciones: Solo de noche',
    );
    expect(
      specialDetail({ ...option, peoplePerClass: 1, conditions: 'Solo de noche' }, CLASE),
    ).toBe('Condiciones: Solo de noche');
  });

  it('keeps the pack name on the receipt only for packs of several people', () => {
    const base = { kind: 'pack' as const, quantity: 4, count: 1 };
    expect(toSavedLine({ ...base, name: 'Pack Pareja', people_per_class: 2 })).toEqual({
      ...base,
      name: 'Pack Pareja',
    });
    expect(toSavedLine({ ...base, name: 'Pack de 4', people_per_class: 1 })).toEqual(base);
    expect(toSavedLine(base)).toEqual(base);
  });
});
