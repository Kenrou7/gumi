import type { TypedSupabaseClient } from '@/lib/supabase/client';

import { verifyForDeletion } from './publicDeletionApi';

type FakeOptions = {
  verifyError?: { message: string } | null;
  role?: string;
  business?: { paused_at: string | null } | null;
  upcoming?: number[] | 'error';
};

function fakeClient({
  verifyError = null,
  role = 'alumno',
  business = null,
  upcoming = [],
}: FakeOptions) {
  const auth = {
    verifyOtp: jest.fn().mockResolvedValue({ error: verifyError }),
    getUser: jest
      .fn()
      .mockResolvedValue({ data: { user: { id: 'u1', email: 'ana@gumi.test' } }, error: null }),
  };
  const rpc = jest.fn((name: string) => {
    if (name === 'my_role') return Promise.resolve({ data: role, error: null });
    if (upcoming === 'error') return Promise.resolve({ data: null, error: { message: 'boom' } });
    return Promise.resolve({
      data: upcoming.map((count, index) => ({
        business_id: `b${index}`,
        upcoming_bookings: count,
      })),
      error: null,
    });
  });
  const chain = {
    select: () => chain,
    eq: () => chain,
    maybeSingle: () =>
      Promise.resolve({
        data: business ? { id: 'b1', name: 'Taller', slug: 'taller', ...business } : null,
        error: null,
      }),
  };
  return { auth, client: { auth, rpc, from: () => chain } as unknown as TypedSupabaseClient };
}

describe('verifyForDeletion', () => {
  beforeEach(() => jest.spyOn(console, 'error').mockImplementation(() => undefined));
  afterEach(() => jest.restoreAllMocks());

  it('checks the code as an email OTP and returns the account mail', async () => {
    const { auth, client } = fakeClient({});
    const context = await verifyForDeletion(client, 'Ana@Gumi.test', '123456');
    expect(auth.verifyOtp).toHaveBeenCalledWith({
      email: 'ana@gumi.test',
      token: '123456',
      type: 'email',
    });
    expect(context).toEqual({ email: 'ana@gumi.test', blocked: false, upcomingBookings: 0 });
  });

  it('throws when the code is wrong', async () => {
    const { client } = fakeClient({ verifyError: { message: 'Token has expired or is invalid' } });
    await expect(verifyForDeletion(client, 'ana@gumi.test', '000000')).rejects.toThrow(/expired/);
  });

  it('blocks a teacher whose business is active, as Perfil does', async () => {
    const { client } = fakeClient({ role: 'profe', business: { paused_at: null } });
    expect((await verifyForDeletion(client, 'a@b.co', '123456')).blocked).toBe(true);
  });

  it('lets a teacher with a paused business go on', async () => {
    const { client } = fakeClient({ role: 'profe', business: { paused_at: '2026-12-01' } });
    expect((await verifyForDeletion(client, 'a@b.co', '123456')).blocked).toBe(false);
  });

  it('adds up the future bookings of every business, for the warning', async () => {
    const { client } = fakeClient({ upcoming: [2, 1] });
    expect((await verifyForDeletion(client, 'a@b.co', '123456')).upcomingBookings).toBe(3);
  });

  it('still continues when the bookings count fails', async () => {
    const { client } = fakeClient({ upcoming: 'error' });
    expect((await verifyForDeletion(client, 'a@b.co', '123456')).upcomingBookings).toBe(0);
  });
});
