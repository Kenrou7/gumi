import {
  keepPreviousData,
  useQuery,
  type QueryKey,
  type UseQueryOptions,
  type UseQueryResult,
} from '@tanstack/react-query';
import { useIsFocused } from 'expo-router';

import { LIVE_REFETCH_INTERVAL_MS } from './config';

/** The polling interval of a screen: only the one in view keeps refreshing. */
export function liveInterval(focused: boolean): number | false {
  return focused ? LIVE_REFETCH_INTERVAL_MS : false;
}

/**
 * `useQuery` that also re-reads every {@link LIVE_REFETCH_INTERVAL_MS} while its screen is the
 * one in view (tabs stay mounted, so "focused" is the navigator's, not the component's). The
 * library pauses the interval while the app is in the background, and the previous data stays
 * on screen while the new arrives, so nothing flickers.
 */
export function useLiveQuery<TData, TKey extends QueryKey>(
  options: Omit<UseQueryOptions<TData, Error, TData, TKey>, 'refetchInterval'>,
): UseQueryResult<TData, Error> {
  const focused = useIsFocused();
  return useQuery({
    // Moving to another week keeps the last one on screen, but never across accounts.
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1] === options.queryKey[1] ? keepPreviousData(previous) : undefined,
    ...options,
    refetchInterval: liveInterval(focused),
  });
}
