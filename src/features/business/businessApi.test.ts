import type { TypedSupabaseClient } from '@/lib/supabase/client';

import {
  createBusiness,
  isSlugAvailable,
  loadMyBusiness,
  setBusinessPaused,
  updateBusiness,
} from './businessApi';

type Result = { data?: unknown; error?: { message: string } | null };

function fakeClient(result: Result) {
  const calls: { fn: string; args: unknown[] }[] = [];
  const chain: Record<string, unknown> = {};
  for (const fn of ['select', 'eq', 'update']) {
    chain[fn] = (...args: unknown[]) => {
      calls.push({ fn, args });
      return chain;
    };
  }
  chain.maybeSingle = () => Promise.resolve({ error: null, ...result });
  chain.then = (resolve: (value: Result) => unknown) => resolve({ error: null, ...result });
  const rpc = jest.fn().mockResolvedValue({ error: null, ...result });
  const client = { rpc, from: () => chain } as unknown as TypedSupabaseClient;
  return { client, rpc, calls };
}

const input = {
  name: 'Mi Estudio',
  slug: 'mi-estudio',
  address: '',
  location: null,
  contactPhone: '+54 11 5555-1234',
  description: '',
  cancellationEnabled: true,
  bookingMode: 'fixed' as const,
};

describe('isSlugAvailable', () => {
  it('returns what the database says', async () => {
    expect(await isSlugAvailable(fakeClient({ data: true }).client, 'a-b')).toBe(true);
    expect(await isSlugAvailable(fakeClient({ data: false }).client, 'a-b')).toBe(false);
  });

  it('throws when the call fails', async () => {
    const { client } = fakeClient({ error: { message: 'boom' } });
    await expect(isSlugAvailable(client, 'a-b')).rejects.toThrow('boom');
  });
});

describe('createBusiness', () => {
  it('calls the transactional RPC and returns the new id', async () => {
    const { client, rpc } = fakeClient({ data: 'biz-1' });
    await expect(createBusiness(client, input)).resolves.toBe('biz-1');
    expect(rpc).toHaveBeenCalledWith('create_business', {
      p_name: 'Mi Estudio',
      p_slug: 'mi-estudio',
      p_address: '',
      p_contact_phone: '+54 11 5555-1234',
      p_description: '',
      p_cancellation_enabled: true,
      p_latitude: undefined,
      p_longitude: undefined,
      p_booking_mode: 'fixed',
    });
  });

  it('sends the chosen way of booking', async () => {
    const { client, rpc } = fakeClient({ data: 'biz-1' });
    await createBusiness(client, { ...input, bookingMode: 'free' });
    expect(rpc).toHaveBeenCalledWith(
      'create_business',
      expect.objectContaining({ p_booking_mode: 'free' }),
    );
  });

  it('sends the confirmed point along with the address', async () => {
    const { client, rpc } = fakeClient({ data: 'biz-1' });
    await createBusiness(client, {
      ...input,
      address: 'Corrientes 1234',
      location: { latitude: -34.60372, longitude: -58.38159 },
    });
    expect(rpc).toHaveBeenCalledWith(
      'create_business',
      expect.objectContaining({
        p_address: 'Corrientes 1234',
        p_latitude: -34.60372,
        p_longitude: -58.38159,
      }),
    );
  });

  it('surfaces database errors (e.g. slug taken)', async () => {
    const { client } = fakeClient({ error: { message: 'duplicate key' } });
    await expect(createBusiness(client, input)).rejects.toThrow('duplicate key');
  });
});

describe('loadMyBusiness', () => {
  it('returns null when there is no business', async () => {
    const { client } = fakeClient({ data: null });
    await expect(loadMyBusiness(client, 'u1')).resolves.toBeNull();
  });

  it('maps nulls to empty strings for the form', async () => {
    const { client } = fakeClient({
      data: {
        id: 'b1',
        name: 'Mi Estudio',
        slug: 'mi-estudio',
        address: null,
        contact_phone: null,
        description: 'Yoga',
        cancellation_enabled: false,
        cancellation_hours: 24,
        listed_in_explore: false,
        requires_validation: true,
        logo_path: null,
        paused_at: null,
        latitude: null,
        longitude: null,
        booking_mode: 'free',
      },
    });
    await expect(loadMyBusiness(client, 'u1')).resolves.toEqual({
      id: 'b1',
      name: 'Mi Estudio',
      slug: 'mi-estudio',
      address: '',
      contactPhone: '',
      description: 'Yoga',
      cancellationEnabled: false,
      cancellationHours: 24,
      listedInExplore: false,
      requiresValidation: true,
      logoPath: null,
      pausedAt: null,
      bookingMode: 'free',
      location: null,
    });
  });
});

describe('setBusinessPaused', () => {
  it('calls the RPC and returns the cancelled bookings', async () => {
    const { client, rpc } = fakeClient({ data: 3 });
    await expect(setBusinessPaused(client, 'b1', true)).resolves.toBe(3);
    expect(rpc).toHaveBeenCalledWith('set_business_paused', {
      p_business_id: 'b1',
      p_paused: true,
    });
  });

  it('surfaces the error', async () => {
    const { client } = fakeClient({ error: { message: 'forbidden' } });
    await expect(setBusinessPaused(client, 'b1', false)).rejects.toThrow('forbidden');
  });
});

describe('updateBusiness', () => {
  it('trims values and stores empty optionals as null', async () => {
    const { client, calls } = fakeClient({});
    await updateBusiness(client, 'b1', {
      ...input,
      name: '  Nuevo ',
      description: '  ',
      listedInExplore: false,
      requiresValidation: true,
      location: { latitude: -34.60376, longitude: -58.38162 },
    });
    const update = calls.find((call) => call.fn === 'update');
    expect(update?.args[0]).toEqual({
      name: 'Nuevo',
      address: null,
      contact_phone: '+54 11 5555-1234',
      description: null,
      cancellation_enabled: true,
      listed_in_explore: false,
      requires_validation: true,
      latitude: -34.60376,
      longitude: -58.38162,
    });
  });
});
