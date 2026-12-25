import type { AppNotification } from './notificationsApi';
import { bellLabel, notificationHref, notificationText, timeAgo } from './notificationsLogic';

const base: AppNotification = {
  id: 'n1',
  kind: 'booking_confirmed',
  businessName: 'Estudio Gumi',
  sessionTitle: 'Pilates',
  sessionStartsAt: '2027-01-18T21:00:00Z',
  actorName: null,
  undone: false,
  quantity: null,
  note: null,
  expiresAt: null,
  readAt: null,
  createdAt: '2027-01-17T12:00:00Z',
};

describe('notificationText', () => {
  it('tells the student the booking was confirmed, with the class and its time in Buenos Aires', () => {
    expect(notificationText(base)).toMatch(
      /^Tu reserva se confirmó: Pilates \(lun,? 18 ene 18:00\)\.$/,
    );
  });

  it('names the student only in the teacher notices', () => {
    const text = notificationText({ ...base, kind: 'new_request', actorName: 'Beto' });
    expect(text).toContain('Beto pidió lugar');
  });

  it('says when the student took the booking back right away', () => {
    const undone = notificationText({
      ...base,
      kind: 'student_cancelled',
      actorName: 'Ana',
      undone: true,
    });
    const cancelled = notificationText({ ...base, kind: 'student_cancelled', actorName: 'Ana' });
    expect(undone).toContain('deshizo');
    expect(cancelled).toContain('canceló');
  });

  it('still reads well when the class is gone', () => {
    const text = notificationText({ ...base, sessionTitle: null, sessionStartsAt: null });
    expect(text).toBe('Tu reserva se confirmó: la reserva.');
  });
});

describe('notificationText · credits and students', () => {
  it('says how many credits were added and why', () => {
    const text = notificationText({
      ...base,
      kind: 'credits_granted',
      quantity: 5,
      note: 'Regalo',
    });
    expect(text).toBe('Estudio Gumi te cargó 5 créditos: Regalo');
  });

  it('uses the singular and skips a missing reason', () => {
    const text = notificationText({ ...base, kind: 'credits_granted', quantity: 1 });
    expect(text).toBe('Estudio Gumi te cargó 1 crédito.');
  });

  it('warns about expiring credits with the date', () => {
    const text = notificationText({
      ...base,
      kind: 'credits_expiring',
      expiresAt: '2027-01-20T15:00:00Z',
    });
    expect(text).toMatch(/^Tus créditos de Estudio Gumi vencen el /);
  });

  it('names the new student for the staff, and says a class filled up without names', () => {
    expect(notificationText({ ...base, kind: 'new_student', actorName: 'Gina' })).toBe(
      'Gina se sumó a Estudio Gumi.',
    );
    expect(notificationText({ ...base, kind: 'class_full' })).toMatch(/^Se llenó Pilates/);
  });

  it('opens Alumnos for a new student', () => {
    expect(notificationHref('new_student', { status: 'ready', role: 'profe' })).toBe(
      '/comercio/clientes',
    );
  });
});

describe('notificationHref', () => {
  it('opens Solicitudes for a new request', () => {
    expect(notificationHref('new_request', { status: 'ready', role: 'profe' })).toBe(
      '/comercio/solicitudes',
    );
  });

  it('opens the agenda of the side the account is on for the rest', () => {
    expect(notificationHref('booking_confirmed', { status: 'ready', role: 'alumno' })).toBe(
      '/alumno',
    );
    expect(notificationHref('class_cancelled', { status: 'ready', role: 'profe' })).toBe(
      '/comercio',
    );
  });
});

describe('timeAgo', () => {
  const now = new Date('2027-01-17T12:00:00Z');
  it.each([
    ['2027-01-17T11:59:40Z', 'ahora'],
    ['2027-01-17T11:55:00Z', 'hace 5 min'],
    ['2027-01-17T10:00:00Z', 'hace 2 h'],
    ['2027-01-14T12:00:00Z', 'hace 3 d'],
    ['2027-01-18T12:00:00Z', 'ahora'],
  ])('%s → %s', (iso, expected) => {
    expect(timeAgo(iso, now)).toBe(expected);
  });

  it('falls back to the date after a month', () => {
    expect(timeAgo('2026-11-02T15:00:00Z', now)).toMatch(/^lun,? 2 nov$/);
  });
});

describe('bellLabel', () => {
  it('says the unread count out loud', () => {
    expect(bellLabel(3)).toBe('Avisos, 3 sin leer');
    expect(bellLabel(0)).toBe('Avisos');
  });
});
