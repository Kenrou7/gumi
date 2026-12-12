import type { TypedSupabaseClient } from '@/lib/supabase/client';

import type { MyBooking } from './bookingsLogic';

function throwIfError(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

export async function loadMyBookings(
  client: TypedSupabaseClient,
  slug: string,
): Promise<MyBooking[]> {
  const { data, error } = await client.rpc('get_my_bookings', { p_slug: slug });
  throwIfError(error);
  return (data ?? []).map((row) => ({
    bookingId: row.booking_id,
    sessionId: row.session_id,
    title: row.title,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    status: row.status,
    sessionCancelled: row.session_cancelled,
    instructorName: row.instructor_name,
    instructorAvatarPath: row.instructor_avatar_path,
    businessName: row.business_name,
    businessAddress: row.business_address,
    cancelDeadline: row.cancel_deadline,
  }));
}

export async function cancelBooking(client: TypedSupabaseClient, bookingId: string): Promise<void> {
  const { error } = await client.rpc('cancel_booking', { p_booking_id: bookingId });
  throwIfError(error);
}
