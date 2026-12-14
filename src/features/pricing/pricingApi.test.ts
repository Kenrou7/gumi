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
        {
          id: 'a',
          kind: 'single',
          quantity: 1,
          price_ars: 30000,
          validity_days: null,
          name: 'Clase suelta',
          conditions: null,
          is_special: false,
        },
        {
          id: 'b',
          kind: 'pack',
          quantity: 4,
          price_ars: 90000,
          validity_days: 30,
          name: 'Promo verano',
          conditions: 'Válido de lunes a viernes',
          is_special: true,
        },
      ],
    });
    expect(await loadPublicPrices(client, 'estudio')).toEqual([
      {
        id: 'a',
        kind: 'single',
        quantity: 1,
        priceArs: 30000,
        validityDays: null,
        active: true,
        name: 'Clase suelta',
        conditions: null,
        isSpecial: false,
      },
      {
        id: 'b',
        kind: 'pack',
        quantity: 4,
        priceArs: 90000,
        validityDays: 30,
        active: true,
        name: 'Promo verano',
        conditions: 'Válido de lunes a viernes',
        isSpecial: true,
      },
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
  it('explains a name or conditions that are too long', () => {
    const name = new Error('violates check constraint "price_option_name_length"');
    expect(priceErrorMessage(name)).toMatch(/nombre/);
    const conditions = new Error('violates check constraint "price_option_conditions_length"');
    expect(priceErrorMessage(conditions)).toMatch(/condiciones/i);
  });
  it('falls back to a generic message', () => {
    expect(priceErrorMessage(new Error('x'))).toMatch(/No pudimos guardar/);
  });
});
