import type { TypedSupabaseClient } from '@/lib/supabase/client';

import {
  deletePack,
  loadPublicPrices,
  loadSoldOptionIds,
  priceErrorMessage,
  reorderPacks,
} from './pricingApi';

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

describe('loadSoldOptionIds', () => {
  it('returns the ids as a set', async () => {
    const { client, rpc } = rpcClient({ data: ['a', 'b'] });
    expect(await loadSoldOptionIds(client, 'biz')).toEqual(new Set(['a', 'b']));
    expect(rpc).toHaveBeenCalledWith('get_sold_price_option_ids', { p_business_id: 'biz' });
  });
});

describe('deletePack', () => {
  it('calls the RPC and surfaces the database error', async () => {
    const ok = rpcClient({});
    await deletePack(ok.client, 'a');
    expect(ok.rpc).toHaveBeenCalledWith('delete_price_option', { p_option_id: 'a' });
    const sold = rpcClient({ error: { message: 'option_sold' } });
    await expect(deletePack(sold.client, 'a')).rejects.toThrow('option_sold');
  });
});

describe('priceErrorMessage', () => {
  it('tells that a sold pack is deactivated, not deleted', () => {
    expect(priceErrorMessage(new Error('option_sold'))).toMatch(/Desactivalo/);
  });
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
