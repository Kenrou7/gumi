import type { TypedSupabaseClient } from '@/lib/supabase/client';

import { cancelBooking, loadMyBookings } from './bookingsApi';

function fakeClient(result: { data?: unknown; error?: { message: string } | null }) {
  const rpc = jest.fn().mockResolvedValue({ error: null, ...result });
  return { client: { rpc } as unknown as TypedSupabaseClient, rpc };
}

describe('bookingsApi', () => {
  it('maps my bookings', async () => {
    const { client, rpc } = fakeClient({
      data: [
        {
          booking_id: 'b1',
          session_id: 's1',
          title: 'Yoga',
          starts_at: '2026-12-14T21:00:00Z',
          ends_at: '2026-12-14T22:00:00Z',
          status: 'confirmed',
          session_cancelled: false,
          instructor_name: 'Lu',
          business_name: 'Estudio Sol',
          business_address: '',
          cancel_deadline: null,
        },
      ],
    });
    const bookings = await loadMyBookings(client, 'sol');
    expect(rpc).toHaveBeenCalledWith('get_my_bookings', { p_slug: 'sol' });
    expect(bookings).toEqual([
      {
        bookingId: 'b1',
        sessionId: 's1',
        title: 'Yoga',
        startsAt: '2026-12-14T21:00:00Z',
        endsAt: '2026-12-14T22:00:00Z',
        status: 'confirmed',
        sessionCancelled: false,
        instructorName: 'Lu',
        businessName: 'Estudio Sol',
        businessAddress: '',
        cancelDeadline: null,
      },
    ]);
  });

  it('cancels through the RPC and surfaces its error', async () => {
    const ok = fakeClient({ data: null });
    await cancelBooking(ok.client, 'b1');
    expect(ok.rpc).toHaveBeenCalledWith('cancel_booking', { p_booking_id: 'b1' });

    const bad = fakeClient({ error: { message: 'cancellation_too_late' } });
    await expect(cancelBooking(bad.client, 'b1')).rejects.toThrow('cancellation_too_late');
  });
});
