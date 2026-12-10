import type { TypedSupabaseClient } from '@/lib/supabase/client';

import {
  cancelSession,
  createSlot,
  deleteSlot,
  ensureSessions,
  loadSlots,
  updateSlot,
} from './scheduleApi';

type Result = { data?: unknown; error?: { message: string } | null };

function fakeClient(result: Result) {
  const calls: { fn: string; args: unknown[] }[] = [];
  const chain: Record<string, unknown> = {};
  for (const fn of ['select', 'eq', 'insert', 'update', 'delete']) {
    chain[fn] = (...args: unknown[]) => {
      calls.push({ fn, args });
      return chain;
    };
  }
  chain.then = (resolve: (value: Result) => unknown) => resolve({ error: null, ...result });
  const rpc = jest.fn().mockResolvedValue({ error: null, ...result });
  const client = { rpc, from: () => chain } as unknown as TypedSupabaseClient;
  return { client, rpc, calls };
}

const draft = {
  title: ' Yoga ',
  weekday: 1,
  startTime: '9:00',
  durationMinutes: '60',
  capacity: '',
};

describe('loadSlots', () => {
  it('maps rows and trims the seconds of the time', async () => {
    const { client } = fakeClient({
      data: [
        {
          id: 'a',
          title: 'Yoga',
          weekday: 1,
          start_time: '18:00:00',
          duration_minutes: 60,
          capacity: null,
        },
      ],
    });
    expect(await loadSlots(client, 'b1')).toEqual([
      {
        id: 'a',
        title: 'Yoga',
        weekday: 1,
        startTime: '18:00',
        durationMinutes: 60,
        capacity: null,
      },
    ]);
  });
});

describe('createSlot / updateSlot', () => {
  it('normalises the draft: trimmed title, padded time, empty capacity = null', async () => {
    const { client, calls } = fakeClient({});
    await createSlot(client, 'b1', 'i1', draft);
    expect(calls.find((c) => c.fn === 'insert')?.args[0]).toEqual({
      business_id: 'b1',
      instructor_id: 'i1',
      title: 'Yoga',
      weekday: 1,
      start_time: '09:00',
      duration_minutes: 60,
      capacity: null,
    });
    await updateSlot(client, 's1', { ...draft, capacity: '8' });
    expect(calls.find((c) => c.fn === 'update')?.args[0]).toMatchObject({ capacity: 8 });
  });

  it('refuses an invalid start time before calling the database', async () => {
    const { client, calls } = fakeClient({});
    await expect(createSlot(client, 'b1', 'i1', { ...draft, startTime: 'x' })).rejects.toThrow(
      'invalid start time',
    );
    expect(calls).toHaveLength(0);
  });
});

describe('errors and rpc', () => {
  it('throws database errors', async () => {
    await expect(
      deleteSlot(fakeClient({ error: { message: 'boom' } }).client, 's1'),
    ).rejects.toThrow('boom');
  });

  it('cancelSession returns the number of cancelled bookings', async () => {
    const { client, rpc } = fakeClient({ data: 3 });
    expect(await cancelSession(client, 's1')).toBe(3);
    expect(rpc).toHaveBeenCalledWith('cancel_class_session', { p_session_id: 's1' });
  });

  it('ensureSessions calls the idempotent RPC', async () => {
    const { client, rpc } = fakeClient({ data: 0 });
    await ensureSessions(client, 'b1');
    expect(rpc).toHaveBeenCalledWith('ensure_class_sessions', { p_business_id: 'b1' });
  });
});
