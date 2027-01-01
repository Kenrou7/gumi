import type { TypedSupabaseClient } from '@/lib/supabase/client';

import type { Attendee, CalendarSession } from './calendarLogic';
import { normalizeTime, type Slot, type SlotDraft } from './scheduleLogic';

function throwIfError(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

/** Postgres `time` comes back as "HH:MM:SS". */
function trimSeconds(time: string): string {
  return time.slice(0, 5);
}

export async function loadSlots(client: TypedSupabaseClient, businessId: string): Promise<Slot[]> {
  const { data, error } = await client
    .from('class_template')
    .select('id, title, weekday, start_time, duration_minutes, capacity, activity_id')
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
    activityId: row.activity_id,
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
  activityId: string,
): Promise<void> {
  const { error } = await client.from('class_template').insert({
    business_id: businessId,
    instructor_id: instructorId,
    ...toRow(draft),
    activity_id: activityId,
  });
  throwIfError(error);
}

/** `activityId` omitted = keeps the slot's current word. */
export async function updateSlot(
  client: TypedSupabaseClient,
  id: string,
  draft: SlotDraft,
  activityId?: string,
): Promise<void> {
  const { error } = await client
    .from('class_template')
    .update({ ...toRow(draft), ...(activityId ? { activity_id: activityId } : {}) })
    .eq('id', id);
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

/** Classes starting in [from, to), each with who is booked (cancelled bookings don't count). */
export async function loadSessionsInRange(
  client: TypedSupabaseClient,
  businessId: string,
  from: Date,
  to: Date,
): Promise<CalendarSession[]> {
  const { data, error } = await client
    .from('class_session')
    .select(
      'id, template_id, activity_id, title, starts_at, ends_at, capacity, status, original_starts_at',
    )
    .eq('business_id', businessId)
    .gte('starts_at', from.toISOString())
    .lt('starts_at', to.toISOString())
    .order('starts_at', { ascending: true });
  throwIfError(error);
  const rows = data ?? [];
  const attendees = await loadAttendees(
    client,
    businessId,
    rows.map((row) => row.id),
  );
  return rows.map((row) => {
    const going = attendees.get(row.id) ?? [];
    return {
      id: row.id,
      templateId: row.template_id,
      activityId: row.activity_id,
      title: row.title,
      startsAt: row.starts_at,
      endsAt: row.ends_at,
      capacity: row.capacity,
      // The count is places, not bookings: a couple takes two.
      booked: going.reduce((places, attendee) => places + attendee.seats, 0),
      attendees: going,
      status: row.status,
      rescheduled: row.original_starts_at !== null,
    };
  });
}

/** Who is booked in each class (cancelled bookings excluded), in booking order. */
async function loadAttendees(
  client: TypedSupabaseClient,
  businessId: string,
  sessionIds: string[],
): Promise<Map<string, Attendee[]>> {
  const bySession = new Map<string, Attendee[]>();
  if (sessionIds.length === 0) return bySession;
  const { data, error } = await client.rpc('get_sessions_attendees', {
    p_business_id: businessId,
    p_session_ids: sessionIds,
  });
  throwIfError(error);
  for (const row of data ?? []) {
    if (row.status === 'cancelled') continue;
    const list = bySession.get(row.session_id) ?? [];
    list.push({
      fullName: row.full_name,
      status: row.status,
      seats: row.seats,
      companionName: row.companion_name,
    });
    bySession.set(row.session_id, list);
  }
  return bySession;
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

/** Deletes one future class without bookings; a weekly one is not generated again that day. */
export async function deleteSession(client: TypedSupabaseClient, sessionId: string): Promise<void> {
  const { error } = await client.rpc('delete_class_session', { p_session_id: sessionId });
  throwIfError(error);
}

export type SessionChange = {
  startsAt: Date;
  durationMinutes: number;
  capacity: number;
};

/** Moves or changes one class without touching the weekly schedule. Bookings stay in it. */
export async function rescheduleSession(
  client: TypedSupabaseClient,
  sessionId: string,
  change: SessionChange,
): Promise<void> {
  const { error } = await client.rpc('reschedule_class_session', {
    p_session_id: sessionId,
    p_starts_at: change.startsAt.toISOString(),
    p_duration_minutes: change.durationMinutes,
    p_capacity: change.capacity,
  });
  throwIfError(error);
}
