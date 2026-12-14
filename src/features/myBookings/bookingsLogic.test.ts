import {
  cancelBlockedReason,
  cancelErrorMessage,
  canCancel,
  companionText,
  creditsText,
  historyLabel,
  isUpcoming,
  seatsErrorMessage,
  splitBookings,
  type MyBooking,
} from './bookingsLogic';

const NOW = new Date('2026-12-10T12:00:00Z');

function booking(overrides: Partial<MyBooking> = {}): MyBooking {
  return {
    bookingId: 'b1',
    sessionId: 's1',
    title: 'Yoga',
    startsAt: '2026-12-14T21:00:00Z',
    endsAt: '2026-12-14T22:00:00Z',
    status: 'confirmed',
    sessionCancelled: false,
    instructorName: 'Lu',
    instructorAvatarPath: null,
    businessName: 'Estudio Sol',
    businessAddress: 'Av. Siempreviva 742',
    cancelDeadline: '2026-12-13T21:00:00Z',
    seats: 1,
    companionName: null,
    maxSeats: 1,
    ...overrides,
  };
}

describe('companionText', () => {
  it('says nothing when going alone', () => {
    expect(companionText(booking())).toBeNull();
  });
  it('names the companion and counts the places', () => {
    expect(companionText(booking({ seats: 2, companionName: 'Juan' }))).toBe(
      'Vas con Juan (2 lugares)',
    );
  });
  it('counts people when the companion has no name', () => {
    expect(companionText(booking({ seats: 2 }))).toBe('Vas con 1 persona más (2 lugares)');
    expect(companionText(booking({ seats: 3 }))).toBe('Vas con 2 personas más (3 lugares)');
  });
});

describe('seatsErrorMessage', () => {
  it('explains a full class and a pack that does not reach', () => {
    expect(seatsErrorMessage(new Error('session_full'))).toContain('No quedan lugares');
    expect(seatsErrorMessage(new Error('seats_not_allowed'))).toContain('pack');
    expect(seatsErrorMessage(new Error('boom'))).toContain('No pudimos');
  });
});

describe('isUpcoming', () => {
  it('is true for a live booking in the future', () => {
    expect(isUpcoming(booking(), NOW)).toBe(true);
    expect(isUpcoming(booking({ status: 'pending' }), NOW)).toBe(true);
  });

  it.each([
    ['cancelled', { status: 'cancelled' as const }],
    ['attended', { status: 'attended' as const }],
    ['class called off', { sessionCancelled: true }],
    ['already started', { startsAt: '2026-12-10T11:00:00Z' }],
  ])('is false when %s', (_name, overrides) => {
    expect(isUpcoming(booking(overrides), NOW)).toBe(false);
  });
});

describe('canCancel', () => {
  it('allows a confirmed booking before the deadline', () => {
    expect(canCancel(booking(), NOW)).toBe(true);
  });

  it('refuses a confirmed booking after the deadline', () => {
    expect(canCancel(booking({ cancelDeadline: '2026-12-10T11:59:00Z' }), NOW)).toBe(false);
  });

  it('refuses a confirmed booking when the shop turned cancelling off', () => {
    expect(canCancel(booking({ cancelDeadline: null }), NOW)).toBe(false);
  });

  it('always lets a pending booking go (no credit at stake)', () => {
    expect(canCancel(booking({ status: 'pending', cancelDeadline: null }), NOW)).toBe(true);
  });

  it('refuses anything that is not upcoming', () => {
    expect(canCancel(booking({ status: 'cancelled' }), NOW)).toBe(false);
  });
});

describe('cancelBlockedReason', () => {
  it('is null when cancelling is possible or the booking is not upcoming', () => {
    expect(cancelBlockedReason(booking(), NOW)).toBeNull();
    expect(cancelBlockedReason(booking({ status: 'cancelled' }), NOW)).toBeNull();
  });

  it('explains a disabled shop and a missed deadline', () => {
    expect(cancelBlockedReason(booking({ cancelDeadline: null }), NOW)).toMatch(/no permite/);
    expect(cancelBlockedReason(booking({ cancelDeadline: '2026-12-10T00:00:00Z' }), NOW)).toMatch(
      /plazo/,
    );
  });
});

describe('splitBookings', () => {
  it('orders upcoming soonest-first and history most-recent-first', () => {
    const later = booking({ bookingId: 'later', startsAt: '2026-12-20T21:00:00Z' });
    const sooner = booking({ bookingId: 'sooner', startsAt: '2026-12-12T21:00:00Z' });
    const old = booking({ bookingId: 'old', status: 'attended', startsAt: '2026-12-01T21:00:00Z' });
    const recent = booking({
      bookingId: 'recent',
      status: 'cancelled',
      startsAt: '2026-12-08T21:00:00Z',
    });
    const { upcoming, history } = splitBookings([later, old, sooner, recent], NOW);
    expect(upcoming.map((b) => b.bookingId)).toEqual(['sooner', 'later']);
    expect(history.map((b) => b.bookingId)).toEqual(['recent', 'old']);
  });
});

describe('historyLabel', () => {
  it('describes each outcome, with a called-off class reading as cancelled', () => {
    expect(historyLabel(booking({ status: 'attended' }))).toBe('Asististe');
    expect(historyLabel(booking({ status: 'no_show' }))).toBe('Faltaste');
    expect(historyLabel(booking({ status: 'cancelled' }))).toBe('Cancelado');
    expect(historyLabel(booking({ sessionCancelled: true }))).toBe('Cancelado');
  });
});

describe('cancelErrorMessage', () => {
  it('maps RPC codes and falls back to a generic message', () => {
    expect(cancelErrorMessage(new Error('cancellation_too_late'))).toMatch(/plazo/);
    expect(cancelErrorMessage(new Error('cancellation_disabled'))).toMatch(/no permite/);
    expect(cancelErrorMessage(new Error('boom'))).toBe('No pudimos cancelar. Probá de nuevo.');
    expect(cancelErrorMessage('weird')).toBe('No pudimos cancelar. Probá de nuevo.');
  });
});

describe('creditsText', () => {
  it('handles zero, one and many', () => {
    expect(creditsText(0)).toBe('No te quedan créditos');
    expect(creditsText(1)).toBe('1 crédito disponible');
    expect(creditsText(3)).toBe('3 créditos disponibles');
  });
});
