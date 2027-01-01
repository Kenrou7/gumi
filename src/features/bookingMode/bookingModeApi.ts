import type { TypedSupabaseClient } from '@/lib/supabase/client';

import {
  readBookingMode,
  type BookingMode,
  type MissingPiece,
  type ModeChangePreview,
} from './bookingModeLogic';

function throwIfError(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

const PIECES: readonly string[] = ['services', 'windows', 'templates'];

/** What switching to `mode` would do and what it still needs; changes nothing. */
export async function previewBookingModeChange(
  client: TypedSupabaseClient,
  businessId: string,
  mode: BookingMode,
): Promise<ModeChangePreview> {
  const { data, error } = await client.rpc('preview_booking_mode_change', {
    p_business_id: businessId,
    p_mode: mode,
  });
  throwIfError(error);
  const row = data?.[0];
  if (!row) throw new Error('preview_booking_mode_change returned no row');
  return {
    missing: row.missing.filter((piece) => PIECES.includes(piece)) as MissingPiece[],
    keptSessions: row.kept_sessions,
    keptBookings: row.kept_bookings,
    closingSessions: row.closing_sessions,
    serviceAppointments: row.service_appointments,
  };
}

/** Switches the format in one transaction; the database refuses if the minimum is missing. */
export async function setBookingMode(
  client: TypedSupabaseClient,
  businessId: string,
  mode: BookingMode,
): Promise<void> {
  const { error } = await client.rpc('set_booking_mode', {
    p_business_id: businessId,
    p_mode: mode,
  });
  throwIfError(error);
}

/** The format of a shop, for the public page (which only knows the slug). */
export async function loadBookingModeBySlug(
  client: TypedSupabaseClient,
  slug: string,
): Promise<BookingMode> {
  const { data, error } = await client.rpc('get_business_booking_mode_by_slug', { p_slug: slug });
  throwIfError(error);
  return readBookingMode(data);
}
