import type { TypedSupabaseClient } from '@/lib/supabase/client';

import { leaveBusiness, loadCreditHistory, loadMyBusinesses } from './myBusinessesApi';

function fakeClient(result: { data?: unknown; error?: { message: string } | null }) {
  const rpc = jest.fn().mockResolvedValue({ error: null, ...result });
  return { client: { rpc } as unknown as TypedSupabaseClient, rpc };
}

describe('myBusinessesApi', () => {
  it('maps my businesses', async () => {
    const { client } = fakeClient({
      data: [
        {
          business_id: 'b1',
          slug: 'sol',
          name: 'Sol',
          credits: 2,
          upcoming_bookings: 1,
          has_prices: true,
          logo_path: 's/1.jpg',
          address: 'Salta 123',
          next_expiry: '2027-01-12T12:00:00Z',
          latitude: -34.6,
          longitude: -58.4,
          tags: ['torno'],
        },
      ],
    });
    await expect(loadMyBusinesses(client)).resolves.toEqual([
      {
        businessId: 'b1',
        slug: 'sol',
        name: 'Sol',
        credits: 2,
        upcomingBookings: 1,
        hasPrices: true,
        logoPath: 's/1.jpg',
        address: 'Salta 123',
        location: { latitude: -34.6, longitude: -58.4 },
        nextExpiry: '2027-01-12T12:00:00Z',
        tags: ['torno'],
      },
    ]);
  });

  it('maps the credit history of a business', async () => {
    const { client, rpc } = fakeClient({
      data: [
        {
          entry_id: 'e1',
          created_at: '2026-12-14T21:00:00Z',
          delta: 4,
          reason: 'pack_load',
          note: null,
          session_title: null,
          session_starts_at: null,
        },
      ],
    });
    const entries = await loadCreditHistory(client, 'sol');
    expect(rpc).toHaveBeenCalledWith('get_my_credit_history', { p_slug: 'sol' });
    expect(entries[0]).toMatchObject({ entryId: 'e1', delta: 4, reason: 'pack_load' });
  });

  it('leaves a business through the RPC', async () => {
    const { client, rpc } = fakeClient({});
    await leaveBusiness(client, 'sol');
    expect(rpc).toHaveBeenCalledWith('leave_business', { p_slug: 'sol' });
  });

  it('throws the server message on error', async () => {
    const { client } = fakeClient({ error: { message: 'not_a_member' } });
    await expect(leaveBusiness(client, 'sol')).rejects.toThrow('not_a_member');
  });
});
