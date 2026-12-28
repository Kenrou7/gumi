import type { TypedSupabaseClient } from '@/lib/supabase/client';

import {
  sortWindows,
  trimSeconds,
  type AvailabilityException,
  type ExceptionDraft,
  type Window,
} from './availabilityLogic';

/** The weekly windows of a shop, by database weekday (0 = domingo … 6 = sábado). */
export type WeeklyWindows = Record<number, Window[]>;

export type Availability = { weekly: WeeklyWindows; exceptions: AvailabilityException[] };

function throwIfError(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

export async function loadAvailability(
  client: TypedSupabaseClient,
  businessId: string,
  fromDay: string,
): Promise<Availability> {
  const [windows, exceptions] = await Promise.all([
    client
      .from('availability_window')
      .select('weekday, start_time, end_time')
      .eq('business_id', businessId)
      .order('start_time', { ascending: true }),
    // Past exceptions no longer matter: only today and later are listed.
    client
      .from('availability_exception')
      .select('id, day, kind, start_time, end_time')
      .eq('business_id', businessId)
      .gte('day', fromDay)
      .order('day', { ascending: true })
      .order('start_time', { ascending: true, nullsFirst: true }),
  ]);
  throwIfError(windows.error);
  throwIfError(exceptions.error);

  const weekly: WeeklyWindows = {};
  for (const row of windows.data ?? []) {
    (weekly[row.weekday] ??= []).push({
      start: trimSeconds(row.start_time),
      end: trimSeconds(row.end_time),
    });
  }
  return {
    weekly,
    exceptions: (exceptions.data ?? []).map((row) => ({
      id: row.id,
      day: row.day,
      kind: row.kind === 'closed' ? 'closed' : 'extra',
      window:
        row.start_time && row.end_time
          ? { start: trimSeconds(row.start_time), end: trimSeconds(row.end_time) }
          : null,
    })),
  };
}

/** Leaves the windows of one weekday exactly as given, in one call (all or nothing). */
export async function replaceWeekdayWindows(
  client: TypedSupabaseClient,
  businessId: string,
  weekday: number,
  windows: readonly Window[],
): Promise<void> {
  const sorted = sortWindows(windows);
  const { error } = await client.rpc('replace_weekday_windows', {
    p_business_id: businessId,
    p_weekday: weekday,
    p_starts: sorted.map((w) => w.start),
    p_ends: sorted.map((w) => w.end),
  });
  throwIfError(error);
}

export async function addException(
  client: TypedSupabaseClient,
  businessId: string,
  draft: ExceptionDraft,
): Promise<void> {
  const times =
    draft.kind === 'extra'
      ? { start_time: draft.window.start, end_time: draft.window.end }
      : { start_time: null, end_time: null };
  const { error } = await client
    .from('availability_exception')
    .insert({ business_id: businessId, day: draft.day, kind: draft.kind, ...times });
  throwIfError(error);
}

export async function deleteException(client: TypedSupabaseClient, id: string): Promise<void> {
  const { error } = await client.from('availability_exception').delete().eq('id', id);
  throwIfError(error);
}

/** Spanish message for a failed save; the database's error code says which rule was broken. */
export function availabilityErrorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : '';
  if (message.includes('day_closed_conflict')) {
    return 'Ese día está cerrado o ya tiene otra franja que choca.';
  }
  if (message.includes('overlap')) return 'Esa franja se pisa con otra.';
  if (message.includes('availability_exception_closed_idx')) return 'Ese día ya está cerrado.';
  return 'No pudimos guardar. Probá de nuevo.';
}
