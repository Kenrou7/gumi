import type { TypedSupabaseClient } from '@/lib/supabase/client';

import {
  addException,
  availabilityErrorMessage,
  loadAvailability,
  replaceWeekdayWindows,
} from './availabilityApi';

/** A fake query builder: chained calls return itself, awaiting gives the table's result. */
function fakeClient(
  results: Record<string, { data?: unknown; error?: { message: string } | null }>,
) {
  const inserted: unknown[] = [];
  const rpc = jest.fn(() => Promise.resolve({ error: null }));
  const from = jest.fn((table: string) => {
    const builder: Record<string, unknown> = {
      then: (resolve: (value: unknown) => void) => resolve({ error: null, ...results[table] }),
    };
    for (const method of ['select', 'eq', 'gte', 'order']) builder[method] = () => builder;
    builder.insert = (row: unknown) => {
      inserted.push(row);
      return builder;
    };
    return builder;
  });
  return { client: { from, rpc } as unknown as TypedSupabaseClient, rpc, inserted };
}

describe('loadAvailability', () => {
  it('groups windows by weekday and trims the seconds', async () => {
    const { client } = fakeClient({
      availability_window: {
        data: [
          { weekday: 5, start_time: '08:00:00', end_time: '09:00:00' },
          { weekday: 5, start_time: '16:00:00', end_time: '20:00:00' },
          { weekday: 1, start_time: '09:00:00', end_time: '24:00:00' },
        ],
      },
      availability_exception: {
        data: [
          { id: 'a', day: '2027-03-05', kind: 'closed', start_time: null, end_time: null },
          {
            id: 'b',
            day: '2027-03-12',
            kind: 'extra',
            start_time: '10:00:00',
            end_time: '12:00:00',
          },
        ],
      },
    });
    const result = await loadAvailability(client, 'biz', '2027-03-01');
    expect(result.weekly[5]).toEqual([
      { start: '08:00', end: '09:00' },
      { start: '16:00', end: '20:00' },
    ]);
    expect(result.weekly[1]).toEqual([{ start: '09:00', end: '24:00' }]);
    expect(result.exceptions).toEqual([
      { id: 'a', day: '2027-03-05', kind: 'closed', window: null },
      { id: 'b', day: '2027-03-12', kind: 'extra', window: { start: '10:00', end: '12:00' } },
    ]);
  });

  it('fails loudly when the database does', async () => {
    const { client } = fakeClient({
      availability_window: { error: { message: 'boom' } },
      availability_exception: { data: [] },
    });
    await expect(loadAvailability(client, 'biz', '2027-03-01')).rejects.toThrow('boom');
  });
});

describe('replaceWeekdayWindows', () => {
  it('sends the windows in time order, as two parallel lists', async () => {
    const { client, rpc } = fakeClient({});
    await replaceWeekdayWindows(client, 'biz', 5, [
      { start: '16:00', end: '20:00' },
      { start: '08:00', end: '09:00' },
    ]);
    expect(rpc).toHaveBeenCalledWith('replace_weekday_windows', {
      p_business_id: 'biz',
      p_weekday: 5,
      p_starts: ['08:00', '16:00'],
      p_ends: ['09:00', '20:00'],
    });
  });
});

describe('addException', () => {
  it('saves a closed day without hours', async () => {
    const { client, inserted } = fakeClient({});
    await addException(client, 'biz', {
      day: '2027-03-05',
      kind: 'closed',
      window: { start: '10:00', end: '11:00' },
    });
    expect(inserted).toEqual([
      { business_id: 'biz', day: '2027-03-05', kind: 'closed', start_time: null, end_time: null },
    ]);
  });
});

describe('availabilityErrorMessage', () => {
  it('explains the database rules in Spanish', () => {
    expect(availabilityErrorMessage(new Error('overlap'))).toContain('se pisa');
    expect(availabilityErrorMessage(new Error('day_closed_conflict'))).toContain('cerrado');
    expect(availabilityErrorMessage(new Error('other'))).toContain('No pudimos');
  });
});
