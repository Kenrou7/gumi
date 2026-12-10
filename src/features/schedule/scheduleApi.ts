import type { TypedSupabaseClient } from '@/lib/supabase/client';

import { normalizeTime, type Slot, type SlotDraft } from './scheduleLogic';

function throwIfError(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

export type UpcomingSession = {
  id: string;
  title: string;
  startsAt: string;
  endsAt: string;
  capacity: number;
  status: 'scheduled' | 'cancelled';
};

/** Postgres `time` comes back as "HH:MM:SS". */
function trimSeconds(time: string): string {
  return time.slice(0, 5);
}

export async function loadSlots(client: TypedSupabaseClient, businessId: string): Promise<Slot[]> {
  const { data, error } = await client
    .from('class_template')
    .select('id, title, weekday, start_time, duration_minutes, capacity')
    .eq('business_id', businessId)
    .eq('active', true);
  throwIfError(error);
  return (data ?? []).map((row) => ({
    id: row.id,
    title: row.title,
    weekday: row.weekday,
    startTime: trimSeconds(row.start_time),
    durationMinutes: row.duration_minutes,
    capacity: row.capacity,
  }));
}

function toRow(draft: SlotDraft) {
  const startTime = normalizeTime(draft.startTime);
  if (!startTime) throw new Error('invalid start time');
  return {
    title: draft.title.trim(),
    weekday: draft.weekday,
    start_time: startTime,
    duration_minutes: Number(draft.durationMinutes),
    capacity: draft.capacity.trim() === '' ? null : Number(draft.capacity),
  };
}

/** The signed-in teacher's instructor row: new slots are assigned to them. */
export async function loadMyInstructorId(
  client: TypedSupabaseClient,
  businessId: string,
  userId: string,
): Promise<string> {
  const { data, error } = await client
    .from('instructor')
    .select('id')
    .eq('business_id', businessId)
    .eq('user_id', userId)
    .single();
  throwIfError(error);
  if (!data) throw new Error('instructor not found');
  return data.id;
}

export async function createSlot(
  client: TypedSupabaseClient,
  businessId: string,
  instructorId: string,
  draft: SlotDraft,
): Promise<void> {
  const { error } = await client
    .from('class_template')
    .insert({ business_id: businessId, instructor_id: instructorId, ...toRow(draft) });
  throwIfError(error);
}

export async function updateSlot(
  client: TypedSupabaseClient,
  id: string,
  draft: SlotDraft,
): Promise<void> {
  const { error } = await client.from('class_template').update(toRow(draft)).eq('id', id);
  throwIfError(error);
}

export async function deleteSlot(client: TypedSupabaseClient, id: string): Promise<void> {
  const { error } = await client.from('class_template').delete().eq('id', id);
  throwIfError(error);
}

export async function loadDefaultCapacity(
  client: TypedSupabaseClient,
  businessId: string,
): Promise<number> {
  const { data, error } = await client
    .from('business')
    .select('default_capacity')
    .eq('id', businessId)
    .single();
  throwIfError(error);
  return data?.default_capacity ?? 10;
}

/** Changing it regenerates nothing by itself: existing sessions keep the capacity they were created with. */
export async function saveDefaultCapacity(
  client: TypedSupabaseClient,
  businessId: string,
  capacity: number,
): Promise<void> {
  const { error } = await client
    .from('business')
    .update({ default_capacity: capacity })
    .eq('id', businessId);
  throwIfError(error);
}

/** Extends the generated sessions up to the horizon (idempotent). */
export async function ensureSessions(
  client: TypedSupabaseClient,
  businessId: string,
): Promise<void> {
  const { error } = await client.rpc('ensure_class_sessions', { p_business_id: businessId });
  throwIfError(error);
}

export async function loadUpcomingSessions(
  client: TypedSupabaseClient,
  businessId: string,
  now: Date = new Date(),
  lookbackHours = 0,
): Promise<UpcomingSession[]> {
  // The lookback keeps classes that already started listed, so attendance can be marked.
  const since = new Date(now.getTime() - lookbackHours * 3_600_000);
  const { data, error } = await client
    .from('class_session')
    .select('id, title, starts_at, ends_at, capacity, status')
    .eq('business_id', businessId)
    .gt('starts_at', since.toISOString())
    .order('starts_at', { ascending: true })
    .limit(30);
  throwIfError(error);
  return (data ?? []).map((row) => ({
    id: row.id,
    title: row.title,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    capacity: row.capacity,
    status: row.status,
  }));
}

/** Cancels one class (holiday). Returns how many bookings were cancelled (credits refunded). */
export async function cancelSession(
  client: TypedSupabaseClient,
  sessionId: string,
): Promise<number> {
  const { data, error } = await client.rpc('cancel_class_session', { p_session_id: sessionId });
  throwIfError(error);
  return data ?? 0;
}
