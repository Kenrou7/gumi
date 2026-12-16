import { useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { useUserId } from '@/features/auth/AuthProvider';

import { bookingKeys } from './keys';

/**
 * Call after anything that changes bookings, credits or free spots (book, cancel, approve,
 * reject, add or remove credits): every screen showing them re-reads right away.
 */
export function useInvalidateBookings(): () => Promise<void> {
  const queryClient = useQueryClient();
  const userId = useUserId();
  return useCallback(async () => {
    if (!userId) return;
    await Promise.all(
      bookingKeys(userId).map((queryKey) => queryClient.invalidateQueries({ queryKey })),
    );
  }, [queryClient, userId]);
}
