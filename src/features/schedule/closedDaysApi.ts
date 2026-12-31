import type { TypedSupabaseClient } from '@/lib/supabase/client';

import type { ClosedPeriod, ClosePreview } from './closedDaysLogic';

function throwIfError(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

/** Closures that have not ended yet (the calendar and the list only show what still matters). */
export async function loadClosedPeriods(
  client: TypedSupabaseClient,
  businessId: string,
  fromDay: string,
): Promise<ClosedPeriod[]> {
  const { data, error } = await client
    .from('closed_period')
    .select('id, from_day, to_day, reason')
    .eq('business_id', businessId)
    .gte('to_day', fromDay)
    .order('from_day');
  throwIfError(error);
  return (data ?? []).map((row) => ({
    id: row.id,
    fromDay: row.from_day,
    toDay: row.to_day,
    reason: row.reason,
  }));
}

export async function previewCloseDays(
  client: TypedSupabaseClient,
  businessId: string,
  from: string,
  to: string,
): Promise<ClosePreview> {
  const { data, error } = await client.rpc('preview_close_days', {
    p_business_id: businessId,
    p_from: from,
    p_to: to,
  });
  throwIfError(error);
  const row = data?.[0];
  return { sessions: row?.sessions ?? 0, bookings: row?.bookings ?? 0 };
}

/** Closes the days and cancels every class in them; returns what was cancelled. */
export async function closeDays(
  client: TypedSupabaseClient,
  businessId: string,
  from: string,
  to: string,
  reason: string,
): Promise<ClosePreview> {
  const { data, error } = await client.rpc('close_days', {
    p_business_id: businessId,
    p_from: from,
    p_to: to,
    p_reason: reason,
  });
  throwIfError(error);
  const row = data?.[0];
  return { sessions: row?.sessions ?? 0, bookings: row?.bookings ?? 0 };
}

export async function deleteClosedPeriod(
  client: TypedSupabaseClient,
  periodId: string,
): Promise<void> {
  const { error } = await client.rpc('delete_closed_period', { p_period_id: periodId });
  throwIfError(error);
}
