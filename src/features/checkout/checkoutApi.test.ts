import { track } from '@/lib/analytics/analytics';
import type { TypedSupabaseClient } from '@/lib/supabase/client';

import { createPaymentRequest } from './checkoutApi';

jest.mock('@/lib/analytics/analytics', () => ({ track: jest.fn() }));

describe('createPaymentRequest analytics', () => {
  beforeEach(() => jest.clearAllMocks());

  it('sends one booking_created per confirmed and per pending booking', async () => {
    const client = {
      rpc: jest.fn().mockResolvedValue({
        data: [{ request_id: 'r1', confirmed_count: 1, pending_count: 2 }],
        error: null,
      }),
    } as unknown as TypedSupabaseClient;
    await createPaymentRequest(client, ['a', 'b', 'c'], []);
    const statuses = (track as jest.Mock).mock.calls.map(([e]) => e.properties.status);
    expect(statuses).toEqual(['confirmed', 'pending', 'pending']);
  });

  it('sends nothing when the RPC fails', async () => {
    const client = {
      rpc: jest.fn().mockResolvedValue({ data: null, error: { message: 'invalid_sessions' } }),
    } as unknown as TypedSupabaseClient;
    await expect(createPaymentRequest(client, ['a'], [])).rejects.toThrow();
    expect(track).not.toHaveBeenCalled();
  });
});
