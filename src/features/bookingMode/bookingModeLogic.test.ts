import { DEFAULT_BOOKABLE, DEFAULT_BOOKER } from '@/features/vocabulary/vocabulary';

import {
  bookingModeErrorMessage,
  changeLines,
  creditHolders,
  firstMissing,
  missingMessages,
  modeCopy,
  readBookingMode,
  type ModeChangePreview,
} from './bookingModeLogic';

const empty: ModeChangePreview = {
  missing: [],
  keptSessions: 0,
  keptBookings: 0,
  closingSessions: 0,
  serviceAppointments: 0,
};

describe('readBookingMode', () => {
  it('knows free hours and falls back to fixed slots', () => {
    expect(readBookingMode('free')).toBe('free');
    expect(readBookingMode('fixed')).toBe('fixed');
    expect(readBookingMode(null)).toBe('fixed');
    expect(readBookingMode('otra cosa')).toBe('fixed');
  });
});

describe('modeCopy', () => {
  it('describes each option with an example, in the words of the business', () => {
    expect(modeCopy('fixed', DEFAULT_BOOKER).description).toContain('clientes');
    expect(modeCopy('free', DEFAULT_BOOKER).title).toBe('Horas libres');
    expect(modeCopy('fixed', DEFAULT_BOOKER).example).toContain('Alfarería');
  });
});

describe('changeLines', () => {
  it('always says that nothing is cancelled', () => {
    expect(changeLines('free', empty, DEFAULT_BOOKABLE)[0]).toMatch(/ninguna reserva/);
  });

  it('counts the classes that stay with people and the empty ones that stop', () => {
    const lines = changeLines(
      'free',
      { ...empty, keptSessions: 1, keptBookings: 3, closingSessions: 5 },
      DEFAULT_BOOKABLE,
    );
    expect(lines.join(' ')).toContain('Siguen en pie 1 turno con anotados (3 reservas)');
    expect(lines.join(' ')).toContain('Dejan de ofrecerse 5 turnos sin anotados');
  });

  it('leaves out lines with nothing to say', () => {
    expect(changeLines('free', empty, DEFAULT_BOOKABLE)).toHaveLength(1);
  });

  it('going back to fixed slots mentions the service turns that are respected', () => {
    const lines = changeLines('fixed', { ...empty, serviceAppointments: 2 }, DEFAULT_BOOKABLE);
    expect(lines.join(' ')).toContain('Se respetan 2 turnos de servicio ya tomados');
  });
});

describe('missingMessages', () => {
  it('says what is missing for each format', () => {
    expect(missingMessages(['services', 'windows'])).toEqual([
      'Cargá al menos un servicio activo.',
      'Cargá al menos una franja de disponibilidad.',
    ]);
    expect(missingMessages(['templates'])).toEqual(['Cargá al menos un horario en la Agenda.']);
  });
});

describe('firstMissing', () => {
  it('loads the service before the hours, whatever order the database answers in', () => {
    expect(firstMissing(['windows', 'services'])).toBe('services');
    expect(firstMissing(['windows'])).toBe('windows');
    expect(firstMissing(['templates'])).toBe('templates');
  });

  it('has nothing to load when nothing is missing', () => {
    expect(firstMissing([])).toBeNull();
  });
});

describe('creditHolders', () => {
  it('counts only people with credits left', () => {
    expect(
      creditHolders([
        { fullName: 'Ana', credits: 3 },
        { fullName: 'Beto', credits: 0 },
        { fullName: 'Caro', credits: 2 },
      ]),
    ).toEqual({ count: 2, total: 5, names: ['Ana', 'Caro'] });
  });
});

describe('bookingModeErrorMessage', () => {
  it('turns the database codes into text and keeps unknown errors generic', () => {
    expect(bookingModeErrorMessage(new Error('needs_service'))).toBe(
      'Cargá al menos un servicio activo.',
    );
    expect(bookingModeErrorMessage(new Error('boom'))).toMatch(/No pudimos cambiar/);
    expect(bookingModeErrorMessage('x')).toMatch(/No pudimos cambiar/);
  });
});
