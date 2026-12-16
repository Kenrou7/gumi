export type MyBooking = {
  bookingId: string;
  sessionId: string;
  title: string;
  startsAt: string;
  endsAt: string;
  status: 'pending' | 'confirmed' | 'cancelled' | 'attended' | 'no_show';
  sessionCancelled: boolean;
  /** Who teaches it (display name only). */
  instructorName: string;
  instructorAvatarPath: string | null;
  businessName: string;
  businessAddress: string;
  /** Last moment to cancel a confirmed booking; null when the shop doesn't allow cancelling. */
  cancelDeadline: string | null;
  /** Places the booking takes (2 when going as a couple). */
  seats: number;
  companionName: string | null;
  /** Most people the pack that paid this booking lets in (1 for an ordinary pack). */
  maxSeats: number;
  /** Until when a confirmed booking can be undone for free; null when it can't. */
  undoDeadline: string | null;
};

/** "Vas con Juan (2 lugares)" / "Vas con 1 persona más (2 lugares)"; null when going alone. */
export function companionText(booking: Pick<MyBooking, 'seats' | 'companionName'>): string | null {
  if (booking.seats <= 1) return null;
  const who =
    booking.companionName ??
    `${booking.seats - 1} ${booking.seats === 2 ? 'persona más' : 'personas más'}`;
  return `Vas con ${who} (${booking.seats} lugares)`;
}

const SEATS_ERRORS: Record<string, string> = {
  session_full: 'No quedan lugares para sumar a alguien más en esta clase.',
  seats_not_allowed: 'Tu pack no alcanza para tantas personas por clase.',
  not_confirmed: 'Primero tiene que confirmarse tu turno.',
  session_past: 'Esa clase ya empezó.',
  booking_not_found: 'No encontramos ese turno.',
  invalid_seats: 'Revisá la cantidad de personas y el nombre.',
};

/** Spanish message for a failed set_booking_seats call. */
export function seatsErrorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : '';
  const code = Object.keys(SEATS_ERRORS).find((key) => message.includes(key));
  return (code && SEATS_ERRORS[code]) || 'No pudimos guardar con quién vas. Probá de nuevo.';
}

/** A booking still holding a spot in a class that hasn't started and wasn't called off. */
export function isUpcoming(booking: MyBooking, now: Date): boolean {
  return (
    (booking.status === 'pending' || booking.status === 'confirmed') &&
    !booking.sessionCancelled &&
    new Date(booking.startsAt).getTime() > now.getTime()
  );
}

/** Whole minutes left to undo a booking for free (rounded up); null when the grace is over. */
export function undoMinutesLeft(booking: MyBooking, now: Date): number | null {
  if (booking.undoDeadline === null || !isUpcoming(booking, now)) return null;
  const left = new Date(booking.undoDeadline).getTime() - now.getTime();
  return left > 0 ? Math.ceil(left / 60_000) : null;
}

/** Ids of the confirmed, still undoable bookings for these sessions (the ones just made). */
export function confirmedBookingIds(bookings: MyBooking[], sessionIds: string[]): string[] {
  return bookings
    .filter(
      (b) =>
        b.status === 'confirmed' && b.undoDeadline !== null && sessionIds.includes(b.sessionId),
    )
    .map((b) => b.bookingId);
}

/**
 * Pending bookings hold no credit, so they can always be released; confirmed ones follow the
 * shop's rule (deadline, or never when cancelling is off). The RPC enforces it again.
 */
export function canCancel(booking: MyBooking, now: Date): boolean {
  if (!isUpcoming(booking, now)) return false;
  if (booking.status === 'pending' || undoMinutesLeft(booking, now) !== null) return true;
  return (
    booking.cancelDeadline !== null && now.getTime() <= new Date(booking.cancelDeadline).getTime()
  );
}

/** Why an upcoming booking can't be cancelled; null when it can (or isn't upcoming). */
export function cancelBlockedReason(booking: MyBooking, now: Date): string | null {
  if (!isUpcoming(booking, now) || canCancel(booking, now)) return null;
  return booking.cancelDeadline === null
    ? 'Este comercio no permite cancelar turnos.'
    : 'Ya pasó el plazo para cancelar y recuperar el crédito.';
}

export type SplitBookings = { upcoming: MyBooking[]; history: MyBooking[] };

/** Upcoming soonest-first; history (past, cancelled, attended…) most recent first. */
export function splitBookings(bookings: MyBooking[], now: Date): SplitBookings {
  const byStart = (a: MyBooking, b: MyBooking) =>
    new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime();
  const upcoming = bookings.filter((b) => isUpcoming(b, now)).sort(byStart);
  const history = bookings.filter((b) => !isUpcoming(b, now)).sort((a, b) => byStart(b, a));
  return { upcoming, history };
}

const HISTORY_LABEL: Record<MyBooking['status'], string> = {
  pending: 'Sin confirmar',
  confirmed: 'No se registró asistencia',
  attended: 'Asististe',
  no_show: 'Faltaste',
  cancelled: 'Cancelado',
};

/** Label for a history row; a class the teacher called off reads as cancelled. */
export function historyLabel(booking: MyBooking): string {
  return booking.sessionCancelled ? HISTORY_LABEL.cancelled : HISTORY_LABEL[booking.status];
}

const CANCEL_ERRORS: Record<string, string> = {
  cancellation_too_late: 'Ya pasó el plazo para cancelar este turno.',
  cancellation_disabled: 'Este comercio no permite cancelar turnos.',
  session_past: 'Esa clase ya empezó.',
  booking_not_cancellable: 'Ese turno ya estaba cancelado.',
  booking_not_found: 'No encontramos ese turno.',
};

/** Spanish message for a failed cancel_booking call (RPC error codes arrive in the message). */
export function cancelErrorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : '';
  const code = Object.keys(CANCEL_ERRORS).find((key) => message.includes(key));
  return (code && CANCEL_ERRORS[code]) || 'No pudimos cancelar. Probá de nuevo.';
}
