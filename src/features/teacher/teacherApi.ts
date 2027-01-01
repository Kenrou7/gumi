import type { TypedSupabaseClient } from '@/lib/supabase/client';

import type { CreditExpiry } from './creditExpiries';
import type { AdjustmentInput, PackInput } from './teacherLogic';

function throwIfError(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

export type PendingRequest = {
  bookingId: string;
  userId: string;
  fullName: string;
  avatarPath: string | null;
  sessionTitle: string;
  startsAt: string;
};

export type StudentOverview = {
  userId: string;
  fullName: string;
  avatarPath: string | null;
  blocked: boolean;
  credits: number;
  nextExpiry: string | null;
};

export type StudentContact = { phone: string | null; email: string | null };

/** Phone and login mail of a student; the database only answers to the business staff. */
export async function loadStudentContact(
  client: TypedSupabaseClient,
  businessId: string,
  userId: string,
): Promise<StudentContact> {
  const { data, error } = await client.rpc('get_student_contact', {
    p_business_id: businessId,
    p_user_id: userId,
  });
  throwIfError(error);
  const row = data?.[0];
  return { phone: row?.phone || null, email: row?.contact_email || null };
}

export type RosterEntry = {
  bookingId: string;
  userId: string;
  fullName: string;
  avatarPath: string | null;
  status: 'pending' | 'confirmed' | 'attended' | 'no_show';
  /** Credits the student has left (valid packs). */
  credits: number;
  /** Places the booking takes (2 for a couple pack). */
  seats: number;
  /** Who comes along, written by the student; null when nobody or not named. */
  companionName: string | null;
};

export async function loadPendingRequests(
  client: TypedSupabaseClient,
  businessId: string,
): Promise<PendingRequest[]> {
  const { data, error } = await client.rpc('get_pending_requests', { p_business_id: businessId });
  throwIfError(error);
  return (data ?? []).map((row) => ({
    bookingId: row.booking_id,
    userId: row.user_id,
    fullName: row.full_name,
    avatarPath: row.avatar_path,
    sessionTitle: row.session_title,
    startsAt: row.starts_at,
  }));
}

export async function approveRequest(
  client: TypedSupabaseClient,
  bookingId: string,
  pack: PackInput,
): Promise<void> {
  const { error } = await client.rpc('approve_pending_booking', {
    p_booking_id: bookingId,
    p_quantity: pack.quantity,
    p_days: pack.days,
    p_people: pack.people ?? 1,
  });
  throwIfError(error);
}

/** Confirms a pending booking with the student's own credits (shops that validate each one). */
export async function validateRequest(
  client: TypedSupabaseClient,
  bookingId: string,
): Promise<void> {
  const { error } = await client.rpc('validate_booking', { p_booking_id: bookingId });
  throwIfError(error);
}

export async function rejectRequest(client: TypedSupabaseClient, bookingId: string): Promise<void> {
  const { error } = await client.rpc('reject_pending_booking', { p_booking_id: bookingId });
  throwIfError(error);
}

export async function loadStudents(
  client: TypedSupabaseClient,
  businessId: string,
): Promise<StudentOverview[]> {
  const { data, error } = await client.rpc('get_students_overview', { p_business_id: businessId });
  throwIfError(error);
  return (data ?? []).map((row) => ({
    userId: row.user_id,
    fullName: row.full_name,
    avatarPath: row.avatar_path,
    blocked: row.status === 'blocked',
    credits: row.credits,
    nextExpiry: row.next_expiry,
  }));
}

/** Credits the student still has per expiry day, closest first; only the business staff can ask. */
export async function loadCreditExpiries(
  client: TypedSupabaseClient,
  businessId: string,
  userId: string,
): Promise<CreditExpiry[]> {
  const { data, error } = await client.rpc('get_student_credit_expiries', {
    p_business_id: businessId,
    p_user_id: userId,
  });
  throwIfError(error);
  return (data ?? []).map((row) => ({ expiresOn: row.expires_on, credits: row.credits }));
}

export type ConfirmedBooking = { bookingId: string; title: string; startsAt: string };

type AdjustResult = { confirmed?: { booking_id: string; title: string; starts_at: string }[] };

/**
 * Positive adds a pack that lasts `days` and confirms the student's pending bookings the new
 * credits cover (closest class first); negative takes from the packs expiring first.
 */
export async function adjustCredits(
  client: TypedSupabaseClient,
  businessId: string,
  userId: string,
  adjustment: AdjustmentInput,
  days: number,
): Promise<ConfirmedBooking[]> {
  const { data, error } = await client.rpc('adjust_credits', {
    p_business_id: businessId,
    p_user_id: userId,
    p_delta: adjustment.delta,
    p_note: adjustment.note,
    p_days: days,
  });
  throwIfError(error);
  const result = (data ?? {}) as AdjustResult;
  return (result.confirmed ?? []).map((row) => ({
    bookingId: row.booking_id,
    title: row.title,
    startsAt: row.starts_at,
  }));
}

export async function loadRoster(
  client: TypedSupabaseClient,
  sessionId: string,
): Promise<RosterEntry[]> {
  const { data, error } = await client.rpc('get_session_roster', { p_session_id: sessionId });
  throwIfError(error);
  return (data ?? []).flatMap((row) =>
    row.status === 'cancelled'
      ? []
      : [
          {
            bookingId: row.booking_id,
            userId: row.user_id,
            fullName: row.full_name,
            avatarPath: row.avatar_path,
            status: row.status,
            credits: row.credits,
            seats: row.seats,
            companionName: row.companion_name,
          },
        ],
  );
}

export async function markAttendance(
  client: TypedSupabaseClient,
  bookingId: string,
  attended: boolean,
): Promise<void> {
  const { error } = await client.rpc('mark_attendance', {
    p_booking_id: bookingId,
    p_attended: attended,
  });
  throwIfError(error);
}

/** Books someone even if the class is full. `charge` takes 1 credit; otherwise it's a courtesy. */
export async function addOverCapacity(
  client: TypedSupabaseClient,
  sessionId: string,
  userId: string,
  charge: boolean,
): Promise<void> {
  const { error } = await client.rpc('add_over_capacity', {
    p_session_id: sessionId,
    p_user_id: userId,
    p_charge: charge,
  });
  throwIfError(error);
}

export type SessionHistoryEntry = {
  sessionId: string;
  title: string;
  startsAt: string;
  cancelled: boolean;
  attended: number;
  noShow: number;
  booked: number;
};

/** The last classes that already started, with how many people came. */
export async function loadSessionHistory(
  client: TypedSupabaseClient,
  businessId: string,
): Promise<SessionHistoryEntry[]> {
  const { data, error } = await client.rpc('get_session_history', { p_business_id: businessId });
  throwIfError(error);
  return (data ?? []).map((row) => ({
    sessionId: row.session_id,
    title: row.title,
    startsAt: row.starts_at,
    cancelled: row.cancelled,
    attended: row.attended,
    noShow: row.no_show,
    booked: row.booked,
  }));
}
