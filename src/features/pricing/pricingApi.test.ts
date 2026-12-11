import type { TypedSupabaseClient } from '@/lib/supabase/client';

import { loadPublicPrices, priceErrorMessage, reorderPacks } from './pricingApi';

function rpcClient(result: { data?: unknown; error?: { message: string } | null }) {
  const rpc = jest.fn().mockResolvedValue({ error: null, ...result });
  return { client: { rpc } as unknown as TypedSupabaseClient, rpc };
}

describe('loadPublicPrices', () => {
  it('maps rows and marks them active', async () => {
    const { client } = rpcClient({
      data: [
        { id: 'a', kind: 'single', quantity: 1, price_ars: 30000, validity_days: null },
        { id: 'b', kind: 'pack', quantity: 4, price_ars: 110000, validity_days: 30 },
      ],
    });
    expect(await loadPublicPrices(client, 'estudio')).toEqual([
      { id: 'a', kind: 'single', quantity: 1, priceArs: 30000, validityDays: null, active: true },
      { id: 'b', kind: 'pack', quantity: 4, priceArs: 110000, validityDays: 30, active: true },
    ]);
  });

  it('throws when the call fails', async () => {
    const { client } = rpcClient({ error: { message: 'boom' } });
    await expect(loadPublicPrices(client, 'estudio')).rejects.toThrow('boom');
  });
});

describe('reorderPacks', () => {
  it('sends the whole order in one call', async () => {
    const { client, rpc } = rpcClient({});
    await reorderPacks(client, 'biz', ['b', 'a']);
    expect(rpc).toHaveBeenCalledWith('reorder_price_options', {
      p_business_id: 'biz',
      p_ids: ['b', 'a'],
    });
  });
});

describe('priceErrorMessage', () => {
  it('explains a repeated pack size', () => {
    const error = new Error(
      'duplicate key value violates unique constraint "price_option_pack_quantity_idx"',
    );
    expect(priceErrorMessage(error)).toMatch(/Ya tenés un pack/);
  });
  it('falls back to a generic message', () => {
    expect(priceErrorMessage(new Error('x'))).toMatch(/No pudimos guardar/);
  });
});
