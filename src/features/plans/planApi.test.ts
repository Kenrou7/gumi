import type { TypedSupabaseClient } from '@/lib/supabase/client';

import {
  expirePremiumTrial,
  loadFeaturedSlugs,
  loadPlanStatus,
  startPremiumTrial,
} from './planApi';

function clientWith(result: { data?: unknown; error?: { message: string } | null }) {
  const rpc = jest.fn().mockResolvedValue({ data: null, error: null, ...result });
  return { client: { rpc } as unknown as TypedSupabaseClient, rpc };
}

const ROW = {
  enabled: true,
  plan_code: 'free',
  plan_name: 'Gratis',
  price_ars: 0,
  max_active_members: 30,
  max_packs: 1,
  featured: false,
  active_clients: 27,
  active_packs: 1,
  state: 'near',
  exhibited: true,
  accepting_clients: true,
  trial_ends_at: null,
  trial_available: true,
  warning_days: 3,
  dev_tools: false,
};

describe('loadPlanStatus', () => {
  it('maps the row and reads an unknown state as ok', async () => {
    const { client, rpc } = clientWith({ data: [ROW] });
    await expect(loadPlanStatus(client, 'b1')).resolves.toMatchObject({
      enabled: true,
      planCode: 'free',
      maxActiveMembers: 30,
      activeClients: 27,
      state: 'near',
    });
    expect(rpc).toHaveBeenCalledWith('get_plan_status', { p_business_id: 'b1' });
    const odd = clientWith({ data: [{ ...ROW, state: 'weird' }] });
    await expect(loadPlanStatus(odd.client, 'b1')).resolves.toMatchObject({ state: 'ok' });
  });

  it('throws when the call fails or returns nothing', async () => {
    await expect(
      loadPlanStatus(clientWith({ error: { message: 'boom' } }).client, 'b1'),
    ).rejects.toThrow('boom');
    await expect(loadPlanStatus(clientWith({ data: [] }).client, 'b1')).rejects.toThrow();
  });
});

describe('startPremiumTrial', () => {
  it('always sends the consent the owner gave by pressing the button', async () => {
    const { client, rpc } = clientWith({ data: '2027-01-24T00:00:00Z' });
    await expect(startPremiumTrial(client, 'b1')).resolves.toBe('2027-01-24T00:00:00Z');
    expect(rpc).toHaveBeenCalledWith('start_premium_trial', {
      p_business_id: 'b1',
      p_consent: true,
    });
  });

  it('throws the database error so it can be explained', async () => {
    const { client } = clientWith({ error: { message: 'trial_already_used' } });
    await expect(startPremiumTrial(client, 'b1')).rejects.toThrow('trial_already_used');
  });
});

describe('expirePremiumTrial', () => {
  it('calls the dev-only function', async () => {
    const { client, rpc } = clientWith({});
    await expirePremiumTrial(client, 'b1');
    expect(rpc).toHaveBeenCalledWith('dev_expire_premium_trial', { p_business_id: 'b1' });
  });
});

describe('loadFeaturedSlugs', () => {
  it('skips the call without slugs and returns a set', async () => {
    const { client, rpc } = clientWith({ data: ['a'] });
    await expect(loadFeaturedSlugs(client, [])).resolves.toEqual(new Set());
    expect(rpc).not.toHaveBeenCalled();
    await expect(loadFeaturedSlugs(client, ['a', 'b'])).resolves.toEqual(new Set(['a']));
  });
});
