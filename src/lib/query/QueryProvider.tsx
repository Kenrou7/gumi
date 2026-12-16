import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';

import { useUserId } from '@/features/auth/AuthProvider';

import { QUERY_STALE_TIME_MS } from './config';
import { bindFocusManager } from './focus';

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: QUERY_STALE_TIME_MS,
        retry: 1,
        refetchOnWindowFocus: true,
        refetchOnReconnect: true,
      },
    },
  });
}

/**
 * Cache for server data. Dropped whenever the signed-in account changes (sign-out, switching
 * accounts), so nobody ever sees the previous account's data.
 */
export function QueryProvider({ children }: { children: ReactNode }) {
  const [client] = useState(createQueryClient);
  const userId = useUserId();

  useEffect(bindFocusManager, []);

  useEffect(() => {
    // Runs on mount too (nothing cached yet) and on every sign-in / sign-out afterwards.
    return () => client.clear();
  }, [client, userId]);

  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
