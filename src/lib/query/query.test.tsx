import { QueryClient, useQueryClient } from '@tanstack/react-query';
import { act, render } from '@testing-library/react-native';
import { Text } from 'react-native';

import { LIVE_REFETCH_INTERVAL_MS } from './config';
import { bookingKeys, queryKeys } from './keys';
import { QueryProvider } from './QueryProvider';
import { liveInterval } from './useLiveQuery';

let mockUserId: string | null = 'u1';

jest.mock('expo-router', () => ({ useIsFocused: () => true }));
jest.mock('@/features/auth/AuthProvider', () => ({ useUserId: () => mockUserId }));

describe('queryKeys', () => {
  it('scopes every booking-related key to the account', () => {
    for (const key of bookingKeys('u1')) expect(key.slice(0, 2)).toEqual(['account', 'u1']);
  });

  it('keeps the signed-out public page apart from any account', () => {
    expect(queryKeys.publicPage(null, 'estudio')).not.toEqual(
      queryKeys.publicPage('u1', 'estudio'),
    );
  });
});

function Probe({ onClient }: { onClient: (client: QueryClient) => void }) {
  onClient(useQueryClient());
  return <Text>listo</Text>;
}

describe('QueryProvider', () => {
  it('drops the cache when the account changes', async () => {
    mockUserId = 'u1';
    let client!: QueryClient;
    const tree = () => (
      <QueryProvider>
        <Probe onClient={(c) => (client = c)} />
      </QueryProvider>
    );
    const view = await render(tree());
    client.setQueryData(queryKeys.taken('u1'), ['clase de u1']);

    mockUserId = 'u2';
    await act(async () => view.rerender(tree()));

    expect(client.getQueryData(queryKeys.taken('u1'))).toBeUndefined();
  });
});

describe('liveInterval', () => {
  it('refreshes on an interval only while the screen is in view', () => {
    expect(liveInterval(true)).toBe(LIVE_REFETCH_INTERVAL_MS);
    expect(liveInterval(false)).toBe(false);
  });
});
