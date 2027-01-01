import { NEUTRAL_BOOKING, phrase, type Word } from '@/features/vocabulary/vocabulary';

/** How a business takes bookings: fixed slots with capacity, or free hours for a service. */
export type BookingMode = 'fixed' | 'free';

/** What a mode still needs before it can be turned on (same codes as the database). */
export type MissingPiece = 'services' | 'windows' | 'templates';

export type ModeChangePreview = {
  missing: MissingPiece[];
  /** Fixed slots with people signed up that stay (they keep taking people until full). */
  keptSessions: number;
  keptBookings: number;
  /** Fixed slots without anyone that stop being offered. */
  closingSessions: number;
  /** Service turns already taken, which are always respected. */
  serviceAppointments: number;
};

export const DEFAULT_BOOKING_MODE: BookingMode = 'fixed';

export function readBookingMode(value: string | null | undefined): BookingMode {
  return value === 'free' ? 'free' : DEFAULT_BOOKING_MODE;
}

export type ModeCopy = { title: string; description: string; example: string };

/** The two options as cards; the word of who books comes from the business (`booker`). */
export function modeCopy(mode: BookingMode, booker: Word): ModeCopy {
  if (mode === 'fixed') {
    return {
      title: 'Horarios fijos',
      description: phrase('Tus {word} se suman a un horario que armás vos, con cupo.', booker, 2),
      example: 'Ej.: Alfarería, martes 18:00, 8 lugares.',
    };
  }
  return {
    title: 'Horas libres',
    description: phrase(
      'Tus {word} eligen un servicio y cualquier hora libre dentro de tu disponibilidad.',
      booker,
      2,
    ),
    example: 'Ej.: Alfarería, viernes de 16 a 20.',
  };
}

const MISSING_TEXT: Record<MissingPiece, string> = {
  services: 'Cargá al menos un servicio activo.',
  windows: 'Cargá al menos una franja de disponibilidad.',
  templates: 'Cargá al menos un horario en la Agenda.',
};

export function missingMessages(missing: readonly MissingPiece[]): string[] {
  return missing.map((piece) => MISSING_TEXT[piece]);
}

/** The piece to load first: the order the shop meets them in (service, then hours, then slots). */
export function firstMissing(missing: readonly MissingPiece[]): MissingPiece | null {
  const order: MissingPiece[] = ['services', 'windows', 'templates'];
  return order.find((piece) => missing.includes(piece)) ?? null;
}

/** What the change does, in the words of the business. Zero counts leave their line out. */
export function changeLines(
  target: BookingMode,
  preview: ModeChangePreview,
  bookable: Word,
): string[] {
  const lines = ['No se cancela ninguna reserva ni se tocan los créditos.'];
  if (target === 'free') {
    if (preview.keptSessions > 0) {
      const kept = phrase('{n} {word}', bookable, preview.keptSessions);
      const bookings = phrase('{n} {word}', NEUTRAL_BOOKING, preview.keptBookings);
      lines.push(
        `Siguen en pie ${kept} con anotados (${bookings}) y siguen aceptando gente hasta llenar el cupo.`,
      );
    }
    if (preview.closingSessions > 0) {
      lines.push(
        `Dejan de ofrecerse ${phrase('{n} {word}', bookable, preview.closingSessions)} sin anotados.`,
      );
    }
  } else {
    lines.push('Los horarios que tenías cargados vuelven a ofrecerse.');
    if (preview.serviceAppointments > 0) {
      const taken =
        preview.serviceAppointments === 1
          ? 'turno de servicio ya tomado'
          : 'turnos de servicio ya tomados';
      lines.push(
        `Se respetan ${preview.serviceAppointments} ${taken}: si un horario pisa uno, esa fecha no se crea.`,
      );
    }
  }
  return lines;
}

export type CreditHolders = { count: number; total: number; names: string[] };

/** Clients with credits left: they keep them, but the shop should talk to them before switching. */
export function creditHolders(
  students: readonly { fullName: string; credits: number }[],
): CreditHolders {
  const holders = students.filter((student) => student.credits > 0);
  return {
    count: holders.length,
    total: holders.reduce((sum, student) => sum + student.credits, 0),
    names: holders.map((student) => student.fullName),
  };
}

const ERROR_TEXT: Record<string, string> = {
  needs_service: MISSING_TEXT.services,
  needs_window: MISSING_TEXT.windows,
  needs_template: MISSING_TEXT.templates,
  unchanged: 'Ya reservan de esa forma.',
};

/** The database's verdict as text; anything unknown stays generic (the caller logs it). */
export function bookingModeErrorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : '';
  return ERROR_TEXT[message] ?? 'No pudimos cambiar la forma de reservar. Probá de nuevo.';
}
