import type { TypedSupabaseClient } from '@/lib/supabase/client';

import {
  bookingErrorMessage,
  bookSession,
  loadMyCredits,
  loadPublicBusiness,
  loadPublicSchedule,
  PAUSED_BUSINESS,
} from './publicApi';

function clientWith(result: { data?: unknown; error?: { message: string } | null }) {
  const rpc = jest.fn().mockResolvedValue({ data: null, error: null, ...result });
  return { client: { rpc } as unknown as TypedSupabaseClient, rpc };
}

describe('loadPublicBusiness', () => {
  it('maps the row and turns nulls into empty strings', async () => {
    const { client, rpc } = clientWith({
      data: [
        {
          name: 'Estudio',
          address: null,
          contact_phone: '+54 11 5555',
          description: null,
          is_staff: true,
          is_paused: false,
          bookings_open: true,
          logo_path: 'b/1.jpg',
          latitude: -34.6,
          longitude: -58.38,
          tags: ['alfarería', 'torno'],
        },
      ],
    });
    await expect(loadPublicBusiness(client, 'estudio')).resolves.toEqual({
      name: 'Estudio',
      address: '',
      latitude: -34.6,
      longitude: -58.38,
      contactPhone: '+54 11 5555',
      description: '',
      isStaff: true,
      logoPath: 'b/1.jpg',
      bookingsOpen: true,
      tags: ['alfarería', 'torno'],
    });
    expect(rpc).toHaveBeenCalledWith('get_public_business', { p_slug: 'estudio' });
  });

  it('says paused, with no data, for a paused shop', async () => {
    const { client } = clientWith({
      data: [
        {
          name: null,
          address: null,
          contact_phone: null,
          description: null,
          is_staff: false,
          is_paused: true,
          logo_path: null,
        },
      ],
    });
    await expect(loadPublicBusiness(client, 'estudio')).resolves.toBe(PAUSED_BUSINESS);
  });

  it('returns null for an unknown slug', async () => {
    const { client } = clientWith({ data: [] });
    await expect(loadPublicBusiness(client, 'nada')).resolves.toBeNull();
  });

  it('throws when the call fails', async () => {
    const { client } = clientWith({ error: { message: 'boom' } });
    await expect(loadPublicBusiness(client, 'x')).rejects.toThrow('boom');
  });
});

describe('loadPublicSchedule', () => {
  it('maps rows to sessions', async () => {
    const { client } = clientWith({
      data: [
        {
          session_id: 's1',
          title: 'Yoga',
          starts_at: 'a',
          ends_at: 'b',
          capacity: 10,
          spots_left: 3,
          cancelled: false,
          instructor_name: 'Lu',
          booked_by_me: true,
          my_booking_status: 'pending',
        },
      ],
    });
    await expect(loadPublicSchedule(client, 'estudio')).resolves.toEqual([
      {
        id: 's1',
        title: 'Yoga',
        startsAt: 'a',
        endsAt: 'b',
        capacity: 10,
        spotsLeft: 3,
        cancelled: false,
        instructorName: 'Lu',
        myBooking: 'pending',
      },
    ]);
  });

  it('is empty when there is no data', async () => {
    const { client } = clientWith({ data: null });
    await expect(loadPublicSchedule(client, 'estudio')).resolves.toEqual([]);
  });
});

describe('bookSession', () => {
  it('returns the resulting status', async () => {
    const { client, rpc } = clientWith({ data: [{ booking_id: 'b1', status: 'confirmed' }] });
    await expect(bookSession(client, 's1')).resolves.toEqual({
      bookingId: 'b1',
      status: 'confirmed',
    });
    expect(rpc).toHaveBeenCalledWith('book_session', { p_session_id: 's1' });
  });

  it('rejects unexpected statuses and RPC errors', async () => {
    const odd = clientWith({ data: [{ booking_id: 'b1', status: 'cancelled' }] });
    await expect(bookSession(odd.client, 's1')).rejects.toThrow('unexpected');
    const bad = clientWith({ error: { message: 'session_full' } });
    await expect(bookSession(bad.client, 's1')).rejects.toThrow('session_full');
  });
});

describe('loadMyCredits', () => {
  it('returns the balance, 0 when empty', async () => {
    expect(await loadMyCredits(clientWith({ data: 3 }).client, 'x')).toBe(3);
    expect(await loadMyCredits(clientWith({ data: null }).client, 'x')).toBe(0);
  });
});

const WORDS = {
  bookable: { singular: 'clase', plural: 'clases', gender: 'f' },
  booker: { singular: 'alumno', plural: 'alumnos', gender: 'm' },
} as const;

describe('bookingErrorMessage', () => {
  it.each([
    ['session_full', /se llenó/],
    ['already_booked', /Ya tenés/],
    ['session_past', /ya pasó/],
    ['session_cancelled', /cancelada/],
    ['no_credits_too_late', /créditos/],
    ['membership_blocked', /no acepta reservas tuyas/],
    ['member_limit_reached', /no tiene más lugares/],
    ['profile_required', /Completá tu perfil/],
    ['staff_cannot_book', /Sos parte del equipo/],
  ])('explains %s', (code, expected) => {
    expect(bookingErrorMessage(new Error(code), WORDS)).toMatch(expected);
  });

  it('falls back to a generic message', () => {
    expect(bookingErrorMessage(new Error('???'), WORDS)).toMatch(/No pudimos reservar/);
    expect(bookingErrorMessage('x', WORDS)).toMatch(/No pudimos reservar/);
  });
});
