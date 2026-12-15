import { loadMyBookings } from '@/features/myBookings/bookingsApi';
import { loadMyBusinesses } from '@/features/myBusinesses/myBusinessesApi';
import type { MyBusiness } from '@/features/myBusinesses/myBusinessesLogic';
import type { CalendarSession } from '@/features/schedule/calendarLogic';
import type { TypedSupabaseClient } from '@/lib/supabase/client';

import { bookingToTakenSession } from './agendaLogic';

export type Taken = { businesses: MyBusiness[]; sessions: CalendarSession[] };

/**
 * The classes the account takes, across every shop where it is a student (get_my_businesses
 * never lists a shop the account teaches at). Bookings come from the caller's own RPC.
 */
export async function loadTaken(client: TypedSupabaseClient): Promise<Taken> {
  const businesses = await loadMyBusinesses(client);
  const perShop = await Promise.all(
    businesses.map(async (business) => {
      const bookings = await loadMyBookings(client, business.slug);
      return bookings.flatMap((b) => bookingToTakenSession(b, business) ?? []);
    }),
  );
  return { businesses, sessions: perShop.flat() };
}
