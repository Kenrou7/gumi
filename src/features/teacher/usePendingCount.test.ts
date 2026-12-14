import type { TypedSupabaseClient } from '@/lib/supabase/client';

import { loadMyBusiness } from '@/features/business/businessApi';
import { loadPendingPayments } from '@/features/checkout/checkoutApi';

import { loadPendingRequests } from './teacherApi';
import { loadPendingCount } from './usePendingCount';

jest.mock('@/features/auth/AuthProvider', () => ({ useUserId: () => null }));
jest.mock('@/lib/supabase/client', () => ({ getSupabase: jest.fn() }));
jest.mock('@/features/business/businessApi', () => ({ loadMyBusiness: jest.fn() }));
jest.mock('@/features/checkout/checkoutApi', () => ({ loadPendingPayments: jest.fn() }));
jest.mock('./teacherApi', () => ({ loadPendingRequests: jest.fn() }));

const client = {} as TypedSupabaseClient;

describe('loadPendingCount', () => {
  it('adds bookings waiting for a pack and payments to confirm', async () => {
    jest.mocked(loadMyBusiness).mockResolvedValue({ id: 'biz' } as never);
    jest.mocked(loadPendingRequests).mockResolvedValue([{}, {}] as never);
    jest.mocked(loadPendingPayments).mockResolvedValue([{}] as never);
    await expect(loadPendingCount(client, 'u1')).resolves.toBe(3);
    expect(loadPendingRequests).toHaveBeenCalledWith(client, 'biz');
    expect(loadPendingPayments).toHaveBeenCalledWith(client, 'biz');
  });

  it('is zero without a business, without asking for requests', async () => {
    jest.mocked(loadMyBusiness).mockResolvedValue(null);
    jest.mocked(loadPendingRequests).mockClear();
    await expect(loadPendingCount(client, 'u1')).resolves.toBe(0);
    expect(loadPendingRequests).not.toHaveBeenCalled();
  });

  it('lets a failure through so the caller can log it', async () => {
    jest.mocked(loadMyBusiness).mockResolvedValue({ id: 'biz' } as never);
    jest.mocked(loadPendingRequests).mockRejectedValue(new Error('rpc'));
    await expect(loadPendingCount(client, 'u1')).rejects.toThrow('rpc');
  });
});
