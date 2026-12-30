import { fireEvent, render, screen } from '@testing-library/react-native';

import { withQueries } from '@/lib/query/testing';

import { BusinessSchedule } from './PublicBusinessScreen';

const mockRpc = jest.fn();
const mockToast = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
  useLocalSearchParams: () => ({}),
  useIsFocused: () => true,
}));
jest.mock('@/lib/supabase/client', () => ({ getSupabase: () => ({ rpc: mockRpc }) }));
jest.mock('@/features/auth/AuthProvider', () => ({
  useAuth: () => ({ access: { status: 'ready', role: 'alumno' } }),
  useUserId: () => 'u1',
}));
jest.mock('@/ui/toast/ToastProvider', () => ({ useToast: () => mockToast }));

const START = Date.now() + 2 * 24 * 60 * 60 * 1000;
function sessionRow(id: string, offsetDays: number) {
  const starts = new Date(START + offsetDays * 24 * 60 * 60 * 1000);
  return {
    session_id: id,
    title: `Yoga ${id}`,
    starts_at: starts.toISOString(),
    ends_at: new Date(starts.getTime() + 60 * 60 * 1000).toISOString(),
    capacity: 5,
    spots_left: 5,
    cancelled: false,
    instructor_name: 'Lu Profe',
    booked_by_me: false,
    my_booking_status: null,
  };
}

const PRICES = [
  { id: 'single', kind: 'single', quantity: 1, price_ars: 30000, validity_days: null },
  { id: 'p2', kind: 'pack', quantity: 2, price_ars: 59000, validity_days: 30 },
  { id: 'p4', kind: 'pack', quantity: 4, price_ars: 110000, validity_days: 30 },
];

function answerRpc(credits: number) {
  mockRpc.mockImplementation((name: string) => {
    switch (name) {
      case 'get_public_business':
        return Promise.resolve({
          data: [
            {
              name: 'Estudio',
              address: null,
              contact_phone: null,
              description: null,
              bookings_open: true,
            },
          ],
          error: null,
        });
      case 'get_public_schedule':
        return Promise.resolve({
          data: [sessionRow('A', 0), sessionRow('B', 1), sessionRow('C', 2)],
          error: null,
        });
      case 'get_business_vocabulary_by_slug':
        return Promise.resolve({
          data: [
            { kind: 'bookable', id: 'b', singular: 'clase', plural: 'clases', gender: 'f' },
            { kind: 'booker', id: 'b', singular: 'alumno', plural: 'alumnos', gender: 'm' },
          ],
          error: null,
        });
      case 'get_business_booking_mode_by_slug':
        return Promise.resolve({ data: 'fixed', error: null });
      case 'get_public_prices':
        return Promise.resolve({ data: PRICES, error: null });
      case 'get_my_credits':
        return Promise.resolve({ data: credits, error: null });
      case 'get_my_businesses':
      case 'get_my_payment_requests':
        return Promise.resolve({ data: [], error: null });
      case 'get_checkout_payment_info':
        return Promise.resolve({
          data: [
            {
              payment_key: 'gumi.estudio',
              holder_name: 'Profe Gumi',
              whatsapp: '5491155551234',
              instructions: null,
            },
          ],
          error: null,
        });
      case 'get_my_bookings':
        return Promise.resolve({
          data: [
            {
              booking_id: 'bk1',
              session_id: 'A',
              title: 'Yoga',
              starts_at: '2099-01-01T10:00:00Z',
              ends_at: '2099-01-01T11:00:00Z',
              status: 'confirmed',
              session_cancelled: false,
              business_name: 'Estudio',
              business_address: '',
              seats: 1,
              max_seats: 1,
              undo_deadline: '2099-01-01T09:00:00Z',
            },
          ],
          error: null,
        });
      case 'create_payment_request':
        return Promise.resolve({
          data: [{ request_id: null, confirmed_count: 1, pending_count: 0 }],
          error: null,
        });
      default:
        return Promise.reject(new Error(`unexpected rpc ${name}`));
    }
  });
}

describe('BusinessSchedule: reservar con precios', () => {
  beforeEach(() => {
    mockRpc.mockReset();
    mockToast.mockReset();
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  it('adds classes to the summary and shows the cheapest total with the pack offer', async () => {
    answerRpc(0);
    await render(withQueries(<BusinessSchedule slug="estudio" />));

    const reservar = await screen.findAllByRole('button', { name: 'Reservar' });
    await fireEvent.press(reservar[0]!);
    await fireEvent.press((await screen.findAllByRole('button', { name: 'Reservar' }))[0]!);
    await fireEvent.press((await screen.findAllByRole('button', { name: 'Reservar' }))[0]!);
    expect(await screen.findByText('3 clases elegidas')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Revisar mi reserva' }));
    // Nothing is chosen for the person: the total waits for them to pick how to pay.
    expect(await screen.findByText('Elegí cómo pagar')).toBeTruthy();
    // 3 classes: pack of 2 + 1 single = $ 89.000; the 4-pack ($ 110.000) is the best deal, offered apart.
    expect(
      screen.getByRole('radio', { name: /pack de 4.*ahorrás 8 %.*la opción que más conviene/ }),
    ).toBeTruthy();
    await fireEvent.press(screen.getByRole('radio', { name: /pack de 2 \+ 1 clase/ }));
    expect(screen.getByLabelText('Total a pagar: $ 89.000')).toBeTruthy();
    // The data notice sits with the confirm button, not loose above the list.
    expect(screen.getByText(/El comercio va a ver tu nombre/)).toBeTruthy();
    expect(mockRpc).not.toHaveBeenCalledWith('create_payment_request', expect.anything());
  });

  it('books with credits only: nothing to pay, no purchase sent', async () => {
    answerRpc(2);
    await render(withQueries(<BusinessSchedule slug="estudio" />));

    await fireEvent.press((await screen.findAllByRole('button', { name: 'Reservar' }))[0]!);
    await fireEvent.press(screen.getByRole('button', { name: 'Revisar mi reserva' }));
    expect(await screen.findByLabelText('Total a pagar: $ 0')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar reserva' }));

    await screen.findAllByRole('button', { name: 'Reservar' });
    expect(mockRpc).toHaveBeenCalledWith('create_payment_request', {
      p_session_ids: ['A'],
      p_lines: [],
    });
    expect(mockToast).toHaveBeenCalledWith(
      '¡Reservado! Te descontamos 1 crédito.',
      'success',
      expect.objectContaining({ label: 'Deshacer' }),
    );
    await mockToast.mock.calls[0][2].onPress();
    expect(mockRpc).toHaveBeenCalledWith('cancel_booking', { p_booking_id: 'bk1' });
  });
});
