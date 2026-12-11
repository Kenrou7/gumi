import type { TypedSupabaseClient } from '@/lib/supabase/client';

import { loadPaymentInfoForStudent, savePaymentInfo } from './paymentApi';

const draft = {
  paymentKey: ' estudio.gumi ',
  holderName: ' Ana Profe ',
  whatsapp: '11 5555-1234',
  instructions: '  ',
};

function fromClient(upsert: jest.Mock) {
  return { from: jest.fn().mockReturnValue({ upsert }) } as unknown as TypedSupabaseClient;
}

describe('savePaymentInfo', () => {
  it('upserts the cleaned values with the whatsapp in wa.me form', async () => {
    const upsert = jest.fn().mockResolvedValue({ error: null });
    await savePaymentInfo(fromClient(upsert), 'biz', draft);
    expect(upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        business_id: 'biz',
        payment_key: 'estudio.gumi',
        holder_name: 'Ana Profe',
        whatsapp: '5491155551234',
        instructions: null,
      }),
    );
  });
  it('refuses an invalid whatsapp before calling the database', async () => {
    const upsert = jest.fn();
    await expect(
      savePaymentInfo(fromClient(upsert), 'biz', { ...draft, whatsapp: '12' }),
    ).rejects.toThrow();
    expect(upsert).not.toHaveBeenCalled();
  });
  it('throws the database error', async () => {
    const upsert = jest.fn().mockResolvedValue({ error: { message: 'boom' } });
    await expect(savePaymentInfo(fromClient(upsert), 'biz', draft)).rejects.toThrow('boom');
  });
});

describe('loadPaymentInfoForStudent', () => {
  it('maps the row, and gives null when the teacher has not set it up', async () => {
    const rpc = jest
      .fn()
      .mockResolvedValueOnce({
        error: null,
        data: [
          {
            payment_key: 'a.b.c.d',
            holder_name: 'Ana',
            whatsapp: '5491155551234',
            instructions: null,
          },
        ],
      })
      .mockResolvedValueOnce({ error: null, data: [] });
    const client = { rpc } as unknown as TypedSupabaseClient;
    expect(await loadPaymentInfoForStudent(client, 'biz')).toEqual({
      paymentKey: 'a.b.c.d',
      holderName: 'Ana',
      whatsapp: '5491155551234',
      instructions: '',
    });
    expect(await loadPaymentInfoForStudent(client, 'biz')).toBeNull();
  });
});
