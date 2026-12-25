import type { TypedSupabaseClient } from '@/lib/supabase/client';

import {
  loadSchedulingRules,
  loadServices,
  saveSchedulingRules,
  saveService,
  serviceErrorMessage,
} from './servicesApi';

/** A fake query builder: every chained call returns itself, and awaiting it gives `result`. */
function fakeClient(result: { data?: unknown; error?: { message: string } | null }) {
  const calls: Record<string, unknown[]> = {};
  const builder: Record<string, unknown> = {
    then: (resolve: (value: unknown) => void) => resolve({ error: null, ...result }),
  };
  for (const method of ['select', 'eq', 'order', 'insert', 'update', 'single']) {
    builder[method] = (...args: unknown[]) => {
      calls[method] = args;
      return builder;
    };
  }
  const from = jest.fn(() => builder);
  return { client: { from } as unknown as TypedSupabaseClient, from, calls };
}

describe('loadServices', () => {
  it('maps the rows, in the order the database gives them', async () => {
    const { client, calls } = fakeClient({
      data: [
        {
          id: 'a',
          name: 'Alfarería inicial',
          duration_minutes: 90,
          price_ars: 55000,
          active: true,
        },
        { id: 'b', name: 'Torno', duration_minutes: 60, price_ars: 65000, active: false },
      ],
    });
    expect(await loadServices(client, 'biz')).toEqual([
      { id: 'a', name: 'Alfarería inicial', durationMinutes: 90, priceArs: 55000, active: true },
      { id: 'b', name: 'Torno', durationMinutes: 60, priceArs: 65000, active: false },
    ]);
    expect(calls.eq).toEqual(['business_id', 'biz']);
    expect(calls.order).toEqual(['position', { ascending: true }]);
  });

  it('throws what the database said', async () => {
    const { client } = fakeClient({ error: { message: 'boom' } });
    await expect(loadServices(client, 'biz')).rejects.toThrow('boom');
  });
});

describe('saveService', () => {
  const input = { name: 'Torno', durationMinutes: 60, priceArs: 65000 };

  it('inserts with the business id when there is no existing service', async () => {
    const { client, calls } = fakeClient({});
    await saveService(client, 'biz', null, input);
    expect(calls.insert).toEqual([
      { business_id: 'biz', name: 'Torno', duration_minutes: 60, price_ars: 65000 },
    ]);
  });

  it('updates only the editable columns of an existing one', async () => {
    const { client, calls } = fakeClient({});
    await saveService(client, 'biz', 'svc', input);
    expect(calls.update).toEqual([{ name: 'Torno', duration_minutes: 60, price_ars: 65000 }]);
    expect(calls.eq).toEqual(['id', 'svc']);
  });
});

describe('scheduling rules', () => {
  it('reads them from the business', async () => {
    const { client } = fakeClient({ data: { prep_minutes: 0, slot_step_minutes: 15 } });
    expect(await loadSchedulingRules(client, 'biz')).toEqual({ prepMinutes: 0, slotStep: 15 });
  });

  it('writes both values', async () => {
    const { client, calls } = fakeClient({});
    await saveSchedulingRules(client, 'biz', { prepMinutes: 10, slotStep: 30 });
    expect(calls.update).toEqual([{ prep_minutes: 10, slot_step_minutes: 30 }]);
    expect(calls.eq).toEqual(['id', 'biz']);
  });
});

describe('serviceErrorMessage', () => {
  it('says when the name is already taken', () => {
    const error = new Error('duplicate key value violates unique constraint "service_name_idx"');
    expect(serviceErrorMessage(error)).toBe('Ya tenés un servicio con ese nombre.');
  });

  it('falls back to a generic message', () => {
    expect(serviceErrorMessage(new Error('x'))).toMatch(/No pudimos guardar/);
  });
});
