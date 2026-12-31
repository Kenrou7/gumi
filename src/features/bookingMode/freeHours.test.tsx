import { render } from '@testing-library/react-native';

import { DEFAULT_BOOKER } from '@/features/vocabulary/vocabulary';
import type { TypedSupabaseClient } from '@/lib/supabase/client';

import { BookingModeCards } from './BookingModeCards';
import { loadFeatureEnabled } from './useFreeHoursEnabled';

function clientAnswering(result: { data: unknown; error: { message: string } | null }) {
  const rpc = jest.fn().mockResolvedValue(result);
  return { client: { rpc } as unknown as TypedSupabaseClient, rpc };
}

describe('loadFeatureEnabled', () => {
  it('asks the database for the named switch', async () => {
    const { client, rpc } = clientAnswering({ data: true, error: null });
    await expect(loadFeatureEnabled(client, 'free_hours')).resolves.toBe(true);
    expect(rpc).toHaveBeenCalledWith('is_feature_enabled', { p_feature: 'free_hours' });
  });

  it('treats anything but true as off', async () => {
    const { client } = clientAnswering({ data: null, error: null });
    await expect(loadFeatureEnabled(client, 'free_hours')).resolves.toBe(false);
  });

  it('throws when it cannot be read (the hook then keeps it off)', async () => {
    const { client } = clientAnswering({ data: null, error: { message: 'boom' } });
    await expect(loadFeatureEnabled(client, 'free_hours')).rejects.toThrow('boom');
  });
});

describe('BookingModeCards', () => {
  it('offers both formats with the switch on', async () => {
    const view = await render(
      <BookingModeCards value="fixed" onChange={jest.fn()} booker={DEFAULT_BOOKER} />,
    );
    expect(view.getAllByRole('radio')).toHaveLength(2);
  });

  it('offers only fixed hours with the switch off', async () => {
    const view = await render(
      <BookingModeCards
        value="fixed"
        onChange={jest.fn()}
        booker={DEFAULT_BOOKER}
        freeHoursEnabled={false}
      />,
    );
    expect(view.getAllByRole('radio')).toHaveLength(1);
  });
});
