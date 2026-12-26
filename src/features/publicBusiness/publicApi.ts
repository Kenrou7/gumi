import { phrase, type Word } from '@/features/vocabulary/vocabulary';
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
  /** Labels the shop put on itself (lowercase), alphabetical. */
  tags: string[];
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
    tags: row.tags ?? [],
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

/** Whether the signed-in person already belongs to this shop (get_my_businesses: own memberships only). */
export async function loadIsMember(client: TypedSupabaseClient, slug: string): Promise<boolean> {
  const { data, error } = await client.rpc('get_my_businesses');
  throwIfError(error);
  return (data ?? []).some((row) => row.slug === slug);
}

// Templates: `phrase` fills in the shop's word ({word}) and `{booker}` its word for who books.
const BOOKING_ERRORS: Record<string, string> = {
  session_full: '{La/El} {word} se llenó. Probá con otro horario.',
  already_booked: 'Ya tenés un lugar en est{a/e} {word}.',
  session_past: '{Esa/Ese} {word} ya pasó.',
  session_cancelled: '{Esa/Ese} {word} fue cancelad{a/o}.',
  session_not_found: 'No encontramos {esa/ese} {word}.',
  membership_blocked: 'Este comercio no acepta reservas tuyas. Hablá con el comercio.',
  member_limit_reached: 'Este comercio no tiene más lugares para {booker} nuevos.',
  profile_required: 'Completá tu perfil antes de reservar.',
  staff_cannot_book: 'Sos parte del equipo de este comercio: anotá a tus {booker} desde la agenda.',
  business_not_ready: 'Este comercio todavía no abrió las reservas.',
  validation_too_late:
    'Falta muy poco para {la/el} {word} y el comercio tiene que validar cada reserva. Probá con {una/un} {word} más adelante.',
  no_credits_too_late:
    'No tenés créditos y falta muy poco para {la/el} {word}: el comercio no llega a cargártelos. Probá con {una/un} {word} más adelante.',
};

/** Spanish message for a failed book_session call (RPC error codes arrive in the message). */
export function bookingErrorMessage(
  error: unknown,
  words: { bookable: Word; booker: Word },
): string {
  const message = error instanceof Error ? error.message : '';
  const code = Object.keys(BOOKING_ERRORS).find((key) => message.includes(key));
  const template = (code && BOOKING_ERRORS[code]) || 'No pudimos reservar. Probá de nuevo.';
  return phrase(template.replaceAll('{booker}', words.booker.plural), words.bookable);
}
