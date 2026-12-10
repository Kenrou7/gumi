import type { TypedSupabaseClient } from '@/lib/supabase/client';

import { joinBusiness, loadPublicBusiness, loadPublicSchedule } from './publicApi';

function clientWith(result: { data?: unknown; error?: { message: string } | null }) {
  const rpc = jest.fn().mockResolvedValue({ data: null, error: null, ...result });
  return { client: { rpc } as unknown as TypedSupabaseClient, rpc };
}

describe('loadPublicBusiness', () => {
  it('maps the row and turns nulls into empty strings', async () => {
    const { client, rpc } = clientWith({
      data: [{ name: 'Estudio', address: null, contact_phone: '+54 11 5555', description: null }],
    });
    await expect(loadPublicBusiness(client, 'estudio')).resolves.toEqual({
      name: 'Estudio',
      address: '',
      contactPhone: '+54 11 5555',
      description: '',
    });
    expect(rpc).toHaveBeenCalledWith('get_public_business', { p_slug: 'estudio' });
  });

  it('returns null for an unknown slug', async () => {
    const { client } = clientWith({ data: [] });
    await expect(loadPublicBusiness(client, 'nada')).resolves.toBeNull();
  });

  it('throws when the call fails', async () => {
    const { client } = clientWith({ error: { message: 'boom' } });
    await expect(loadPublicBusiness(client, 'x')).rejects.toThrow('boom');
  });
});

describe('loadPublicSchedule', () => {
  it('maps rows to sessions', async () => {
    const { client } = clientWith({
      data: [
        {
          session_id: 's1',
          title: 'Yoga',
          starts_at: 'a',
          ends_at: 'b',
          capacity: 10,
          spots_left: 3,
          cancelled: false,
          booked_by_me: true,
        },
      ],
    });
    await expect(loadPublicSchedule(client, 'estudio')).resolves.toEqual([
      {
        id: 's1',
        title: 'Yoga',
        startsAt: 'a',
        endsAt: 'b',
        capacity: 10,
        spotsLeft: 3,
        cancelled: false,
        bookedByMe: true,
      },
    ]);
  });

  it('is empty when there is no data', async () => {
    const { client } = clientWith({ data: null });
    await expect(loadPublicSchedule(client, 'estudio')).resolves.toEqual([]);
  });
});

describe('joinBusiness', () => {
  it('calls the RPC and surfaces errors', async () => {
    const ok = clientWith({});
    await joinBusiness(ok.client, 'estudio');
    expect(ok.rpc).toHaveBeenCalledWith('join_business', { p_slug: 'estudio' });
    const bad = clientWith({ error: { message: 'member limit reached' } });
    await expect(joinBusiness(bad.client, 'estudio')).rejects.toThrow('member limit reached');
  });
});
