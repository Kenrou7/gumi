import { track } from '@/lib/analytics/analytics';
import type { TypedSupabaseClient } from '@/lib/supabase/client';

import type { PublicSession } from './weekView';

export type PublicBusiness = {
  name: string;
  address: string;
  /** Exact point of the shop; null for shops that never picked an address suggestion. */
  latitude: number | null;
  longitude: number | null;
  contactPhone: string;
  description: string;
  /** The signed-in person owns or teaches here: the page is a preview, not a student view. */
  isStaff: boolean;
  logoPath: string | null;
  /**
   * The shop is ready to book (a price and payment details loaded), or the person already has
   * credits there. When false the page only says reservations are not open yet.
   */
  bookingsOpen: boolean;
};

function throwIfError(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

/** A paused shop is not found: the link only says so, with none of its data. */
export const PAUSED_BUSINESS = 'paused';

/**
 * The shop behind a link, PAUSED_BUSINESS when it is paused (and the person is not its staff),
 * or null when the slug doesn't exist. Works without a session.
 */
export async function loadPublicBusiness(
  client: TypedSupabaseClient,
  slug: string,
): Promise<PublicBusiness | typeof PAUSED_BUSINESS | null> {
  const { data, error } = await client.rpc('get_public_business', { p_slug: slug });
  throwIfError(error);
  const row = data?.[0];
  if (!row) return null;
  if (row.is_paused) return PAUSED_BUSINESS;
  return {
    name: row.name,
    address: row.address ?? '',
    latitude: row.latitude ?? null,
    longitude: row.longitude ?? null,
    contactPhone: row.contact_phone ?? '',
    description: row.description ?? '',
    isStaff: row.is_staff === true,
    logoPath: row.logo_path,
    bookingsOpen: row.bookings_open === true,
  };
}

/** Next two weeks of classes with free spots. Works without a session. */
export async function loadPublicSchedule(
  client: TypedSupabaseClient,
  slug: string,
): Promise<PublicSession[]> {
  const { data, error } = await client.rpc('get_public_schedule', { p_slug: slug });
  throwIfError(error);
  return (data ?? []).map((row) => ({
    id: row.session_id,
    title: row.title,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    capacity: row.capacity,
    spotsLeft: row.spots_left,
    cancelled: row.cancelled,
    instructorName: row.instructor_name,
    instructorAvatarPath: row.instructor_avatar_path,
    myBooking:
      row.my_booking_status === 'pending' || row.my_booking_status === 'confirmed'
        ? row.my_booking_status
        : null,
  }));
}

export type BookingResult = { bookingId: string; status: 'pending' | 'confirmed' };

/** Books a spot. Confirmed when the student had a credit, pending otherwise. */
export async function bookSession(
  client: TypedSupabaseClient,
  sessionId: string,
): Promise<BookingResult> {
  const { data, error } = await client.rpc('book_session', { p_session_id: sessionId });
  throwIfError(error);
  const row = data?.[0];
  const status = row?.status;
  if (!row || (status !== 'pending' && status !== 'confirmed')) {
    throw new Error('unexpected booking status');
  }
  track({ name: 'booking_created', properties: { status } });
  return { bookingId: row.booking_id, status };
}

/** Credits still valid for the signed-in student in this business. */
export async function loadMyCredits(client: TypedSupabaseClient, slug: string): Promise<number> {
  const { data, error } = await client.rpc('get_my_credits', { p_slug: slug });
  throwIfError(error);
  return data ?? 0;
}

const BOOKING_ERRORS: Record<string, string> = {
  session_full: 'La clase se llenó. Probá con otro horario.',
  already_booked: 'Ya tenés un lugar en esta clase.',
  session_past: 'Esa clase ya pasó.',
  session_cancelled: 'Esa clase fue cancelada.',
  session_not_found: 'No encontramos esa clase.',
  membership_blocked: 'Este comercio no acepta reservas tuyas. Hablá con tu profe.',
  member_limit_reached: 'Este comercio no tiene más lugares para alumnos nuevos.',
  profile_required: 'Completá tu perfil antes de reservar.',
  staff_cannot_book: 'Sos profe de este comercio: anotá a tus alumnos desde la agenda.',
  business_not_ready: 'Este comercio todavía no abrió las reservas.',
  validation_too_late:
    'Falta muy poco para la clase y tu profe tiene que validar cada reserva. Probá con una clase más adelante.',
  no_credits_too_late:
    'No tenés créditos y falta muy poco para la clase: tu profe no llega a cargártelos. Probá con una clase más adelante.',
};

/** Spanish message for a failed book_session call (RPC error codes arrive in the message). */
export function bookingErrorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : '';
  const code = Object.keys(BOOKING_ERRORS).find((key) => message.includes(key));
  return (code && BOOKING_ERRORS[code]) || 'No pudimos reservar. Probá de nuevo.';
}
