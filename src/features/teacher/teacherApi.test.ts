import type { TypedSupabaseClient } from '@/lib/supabase/client';

import {
  addOverCapacity,
  adjustCredits,
  approveRequest,
  loadCreditExpiries,
  loadPendingRequests,
  loadRoster,
  loadStudentContact,
  loadStudents,
  validateRequest,
} from './teacherApi';

function fakeClient(result: { data?: unknown; error?: { message: string } | null }) {
  const rpc = jest.fn().mockResolvedValue({ error: null, ...result });
  return { client: { rpc } as unknown as TypedSupabaseClient, rpc };
}

describe('teacherApi', () => {
  it('maps the credits per expiry day', async () => {
    const { client, rpc } = fakeClient({
      data: [
        { expires_on: '2027-01-15', credits: 3 },
        { expires_on: '2027-01-30', credits: 2 },
      ],
    });
    await expect(loadCreditExpiries(client, 'biz', 'u1')).resolves.toEqual([
      { expiresOn: '2027-01-15', credits: 3 },
      { expiresOn: '2027-01-30', credits: 2 },
    ]);
    expect(rpc).toHaveBeenCalledWith('get_student_credit_expiries', {
      p_business_id: 'biz',
      p_user_id: 'u1',
    });
  });

  it('maps pending requests', async () => {
    const { client, rpc } = fakeClient({
      data: [
        {
          booking_id: 'b1',
          user_id: 'u1',
          full_name: 'Ana',
          session_id: 's1',
          session_title: 'Yoga',
          starts_at: '2026-12-14T21:00:00Z',
          requested_at: '2026-12-13T10:00:00Z',
        },
      ],
    });
    const requests = await loadPendingRequests(client, 'biz');
    expect(rpc).toHaveBeenCalledWith('get_pending_requests', { p_business_id: 'biz' });
    expect(requests).toEqual([
      {
        bookingId: 'b1',
        userId: 'u1',
        fullName: 'Ana',
        sessionTitle: 'Yoga',
        startsAt: '2026-12-14T21:00:00Z',
      },
    ]);
  });

  it('sends the pack when approving', async () => {
    const { client, rpc } = fakeClient({});
    await approveRequest(client, 'b1', { quantity: 8, days: 15 });
    expect(rpc).toHaveBeenCalledWith('approve_pending_booking', {
      p_booking_id: 'b1',
      p_quantity: 8,
      p_days: 15,
      p_people: 1,
    });
    await approveRequest(client, 'b1', { quantity: 4, days: 30, people: 2 });
    expect(rpc).toHaveBeenLastCalledWith('approve_pending_booking', {
      p_booking_id: 'b1',
      p_quantity: 4,
      p_days: 30,
      p_people: 2,
    });
  });

  it('validates a booking with the student credits and surfaces errors', async () => {
    const { client, rpc } = fakeClient({});
    await validateRequest(client, 'b1');
    expect(rpc).toHaveBeenCalledWith('validate_booking', { p_booking_id: 'b1' });
    const failing = fakeClient({ error: { message: 'no_credits' } });
    await expect(validateRequest(failing.client, 'b1')).rejects.toThrow('no_credits');
  });

  it('flags blocked students and keeps a null expiry', async () => {
    const { client } = fakeClient({
      data: [{ user_id: 'u1', full_name: 'Ana', status: 'blocked', credits: 0, next_expiry: null }],
    });
    expect(await loadStudents(client, 'biz')).toEqual([
      { userId: 'u1', fullName: 'Ana', blocked: true, credits: 0, nextExpiry: null },
    ]);
  });

  it('reads a student contact, with empty values as null', async () => {
    const { client, rpc } = fakeClient({ data: [{ phone: '', contact_email: 'ana@mail.com' }] });
    expect(await loadStudentContact(client, 'biz', 'u1')).toEqual({
      phone: null,
      email: 'ana@mail.com',
    });
    expect(rpc).toHaveBeenCalledWith('get_student_contact', {
      p_business_id: 'biz',
      p_user_id: 'u1',
    });
  });

  it('answers with no contact when the student is not found', async () => {
    const { client } = fakeClient({ data: [] });
    expect(await loadStudentContact(client, 'biz', 'u1')).toEqual({ phone: null, email: null });
  });

  it('sends the signed delta and reason', async () => {
    const { client, rpc } = fakeClient({});
    await adjustCredits(client, 'biz', 'u1', { delta: -2, note: 'Faltó' }, 30);
    expect(rpc).toHaveBeenCalledWith('adjust_credits', {
      p_business_id: 'biz',
      p_user_id: 'u1',
      p_delta: -2,
      p_note: 'Faltó',
      p_days: 30,
    });
  });

  it('returns the bookings confirmed by the added credits', async () => {
    const { client } = fakeClient({
      data: { confirmed: [{ booking_id: 'b1', title: 'Yoga', starts_at: '2027-01-07T21:00:00Z' }] },
    });
    expect(await adjustCredits(client, 'biz', 'u1', { delta: 2, note: '' }, 30)).toEqual([
      { bookingId: 'b1', title: 'Yoga', startsAt: '2027-01-07T21:00:00Z' },
    ]);
  });

  it('skips cancelled rows in the roster', async () => {
    const { client } = fakeClient({
      data: [
        { booking_id: 'b1', user_id: 'u1', full_name: 'Ana', status: 'confirmed', credits: 2 },
        { booking_id: 'b2', user_id: 'u2', full_name: 'Beto', status: 'cancelled', credits: 0 },
      ],
    });
    const roster = await loadRoster(client, 's1');
    expect(roster.map((entry) => [entry.bookingId, entry.credits])).toEqual([['b1', 2]]);
  });

  it('throws the database error message so the UI can map it', async () => {
    const { client } = fakeClient({ error: { message: 'no_credits' } });
    await expect(addOverCapacity(client, 's1', 'u1', true)).rejects.toThrow('no_credits');
  });
});
