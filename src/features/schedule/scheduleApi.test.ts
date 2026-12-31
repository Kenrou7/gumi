import type { TypedSupabaseClient } from '@/lib/supabase/client';

import {
  cancelSession,
  createSlot,
  deleteSession,
  deleteSlot,
  ensureSessions,
  loadSessionsInRange,
  loadSlots,
  rescheduleSession,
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
          activity_id: 'act1',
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
        activityId: 'act1',
      },
    ]);
  });
});

describe('createSlot / updateSlot', () => {
  it('normalises the draft: trimmed title, padded time, empty capacity = null', async () => {
    const { client, calls } = fakeClient({});
    await createSlot(client, 'b1', 'i1', draft, 'act1');
    expect(calls.find((c) => c.fn === 'insert')?.args[0]).toEqual({
      business_id: 'b1',
      instructor_id: 'i1',
      title: 'Yoga',
      weekday: 1,
      start_time: '09:00',
      duration_minutes: 60,
      capacity: null,
      activity_id: 'act1',
    });
    await updateSlot(client, 's1', { ...draft, capacity: '8' });
    expect(calls.find((c) => c.fn === 'update')?.args[0]).toMatchObject({ capacity: 8 });
  });

  it('refuses an invalid start time before calling the database', async () => {
    const { client, calls } = fakeClient({});
    await expect(
      createSlot(client, 'b1', 'i1', { ...draft, startTime: 'x' }, 'act1'),
    ).rejects.toThrow('invalid start time');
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

  it('deleteSession calls the transactional RPC and surfaces its error', async () => {
    const ok = fakeClient({});
    await deleteSession(ok.client, 's1');
    expect(ok.rpc).toHaveBeenCalledWith('delete_class_session', { p_session_id: 's1' });
    const failing = fakeClient({ error: { message: 'session_has_bookings' } });
    await expect(deleteSession(failing.client, 's1')).rejects.toThrow('session_has_bookings');
  });

  describe('loadSessionsInRange', () => {
    function clientByTable(tables: Record<string, Result>) {
      const calls: { table: string; fn: string; args: unknown[] }[] = [];
      const from = (table: string) => {
        const chain: Record<string, unknown> = {};
        for (const fn of ['select', 'eq', 'gte', 'lt', 'in', 'neq', 'order']) {
          chain[fn] = (...args: unknown[]) => {
            calls.push({ table, fn, args });
            return chain;
          };
        }
        chain.then = (resolve: (value: Result) => unknown) =>
          resolve({ error: null, ...tables[table] });
        return chain;
      };
      return { client: { from } as unknown as TypedSupabaseClient, calls };
    }

    const row = (id: string, status: 'scheduled' | 'cancelled' = 'scheduled') => ({
      id,
      template_id: 't1',
      title: 'Yoga',
      starts_at: '2026-12-14T21:30:00Z',
      ends_at: '2026-12-14T22:30:00Z',
      capacity: 8,
      status,
      original_starts_at: id === 'b' ? '2026-12-14T20:00:00Z' : null,
    });

    it('lists who is booked in each session and filters by range', async () => {
      const { client, calls } = clientByTable({
        class_session: { data: [row('a'), row('b'), row('c', 'cancelled')] },
      });
      const rpc = jest.fn().mockResolvedValue({
        error: null,
        data: [
          {
            session_id: 'a',
            user_id: 'u1',
            full_name: 'Ana',
            status: 'confirmed',
            seats: 2,
            companion_name: 'Juan',
          },
          {
            session_id: 'a',
            user_id: 'u2',
            full_name: 'Beto',
            status: 'pending',
            seats: 1,
            companion_name: null,
          },
          {
            session_id: 'a',
            user_id: 'u3',
            full_name: 'Cata',
            status: 'cancelled',
            seats: 1,
            companion_name: null,
          },
          {
            session_id: 'b',
            user_id: 'u1',
            full_name: 'Ana',
            status: 'confirmed',
            seats: 1,
            companion_name: null,
          },
        ],
      });
      Object.assign(client, { rpc });
      const from = new Date('2026-12-14T03:00:00Z');
      const to = new Date('2026-12-21T03:00:00Z');
      const sessions = await loadSessionsInRange(client, 'b1', from, to);
      expect(rpc).toHaveBeenCalledWith('get_sessions_attendees', {
        p_business_id: 'b1',
        p_session_ids: ['a', 'b', 'c'],
      });
      expect(sessions[0]?.attendees).toEqual([
        { fullName: 'Ana', status: 'confirmed', seats: 2, companionName: 'Juan' },
        { fullName: 'Beto', status: 'pending', seats: 1, companionName: null },
      ]);
      // The count is places: Ana + Juan take two, Beto one.
      expect(sessions.map((s) => [s.id, s.booked, s.status])).toEqual([
        ['a', 3, 'scheduled'],
        ['b', 1, 'scheduled'],
        ['c', 0, 'cancelled'],
      ]);
      expect(sessions[0]?.templateId).toBe('t1');
      expect(sessions.map((s) => s.rescheduled)).toEqual([false, true, false]);
      const gte = { table: 'class_session', fn: 'gte', args: ['starts_at', from.toISOString()] };
      const lt = { table: 'class_session', fn: 'lt', args: ['starts_at', to.toISOString()] };
      expect(calls).toContainEqual(gte);
      expect(calls).toContainEqual(lt);
    });

    it('skips the attendees query when the week has no classes', async () => {
      const { client } = clientByTable({ class_session: { data: [] } });
      const rpc = jest.fn();
      Object.assign(client, { rpc });
      expect(await loadSessionsInRange(client, 'b1', new Date(), new Date())).toEqual([]);
      expect(rpc).not.toHaveBeenCalled();
    });

    it('throws database errors', async () => {
      const { client } = clientByTable({ class_session: { error: { message: 'boom' } } });
      await expect(loadSessionsInRange(client, 'b1', new Date(), new Date())).rejects.toThrow(
        'boom',
      );
    });
  });

  it('rescheduleSession sends the new start, duration and capacity to the RPC', async () => {
    const { client, rpc } = fakeClient({ data: null });
    await rescheduleSession(client, 's1', {
      startsAt: new Date('2026-12-14T21:00:00Z'),
      durationMinutes: 45,
      capacity: 6,
    });
    expect(rpc).toHaveBeenCalledWith('reschedule_class_session', {
      p_session_id: 's1',
      p_starts_at: '2026-12-14T21:00:00.000Z',
      p_duration_minutes: 45,
      p_capacity: 6,
    });
  });

  it('ensureSessions calls the idempotent RPC', async () => {
    const { client, rpc } = fakeClient({ data: 0 });
    await ensureSessions(client, 'b1');
    expect(rpc).toHaveBeenCalledWith('ensure_class_sessions', { p_business_id: 'b1' });
  });
});
