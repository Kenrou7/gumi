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

const IN_TWO_DAYS = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
const SESSION_ROW = {
  session_id: 's1',
  title: 'Yoga',
  starts_at: IN_TWO_DAYS.toISOString(),
  ends_at: new Date(IN_TWO_DAYS.getTime() + 60 * 60 * 1000).toISOString(),
  capacity: 5,
  spots_left: 5,
  cancelled: false,
  instructor_name: 'Lu Profe',
  booked_by_me: false,
  my_booking_status: null,
};

function answerRpc(
  bookResult: { data?: unknown; error?: { message: string } | null },
  isStaff = false,
  bookingsOpen = true,
  memberOf: string[] = [],
) {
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
              is_staff: isStaff,
              bookings_open: bookingsOpen,
            },
          ],
          error: null,
        });
      case 'get_public_schedule':
        return Promise.resolve({ data: [SESSION_ROW], error: null });
      case 'get_public_prices':
        return Promise.resolve({ data: [], error: null });
      case 'get_my_credits':
        return Promise.resolve({ data: 0, error: null });
      case 'get_my_payment_requests':
      case 'get_checkout_payment_info':
        return Promise.resolve({ data: [], error: null });
      case 'get_my_businesses':
        return Promise.resolve({ data: memberOf.map((slug) => ({ slug })), error: null });
      case 'book_session':
        return Promise.resolve({ data: null, error: null, ...bookResult });
      default:
        return Promise.reject(new Error(`unexpected rpc ${name}`));
    }
  });
}

describe('BusinessSchedule: reservar', () => {
  beforeEach(() => {
    mockRpc.mockReset();
    mockToast.mockReset();
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  it('books straight away, without a separate "join the business" step', async () => {
    answerRpc({ data: [{ booking_id: 'b1', status: 'confirmed' }] });
    await render(withQueries(<BusinessSchedule slug="estudio" />));

    await fireEvent.press(await screen.findByRole('button', { name: 'Reservar' }));

    expect(mockRpc).toHaveBeenCalledWith('book_session', { p_session_id: 's1' });
    expect(mockRpc).not.toHaveBeenCalledWith('join_business', expect.anything());
    expect(mockToast).toHaveBeenCalledWith(
      expect.stringMatching(/^¡Reservado!/),
      'success',
      expect.objectContaining({ label: 'Deshacer' }),
    );
  });

  it('warns what the shop will see before the first booking there', async () => {
    answerRpc({});
    await render(withQueries(<BusinessSchedule slug="estudio" />));

    expect(
      await screen.findByText('El comercio va a ver tu nombre, mail y teléfono para contactarte.'),
    ).toBeTruthy();
  });

  it('does not repeat the warning once the person is already a client of the shop', async () => {
    answerRpc({}, false, true, ['estudio']);
    await render(withQueries(<BusinessSchedule slug="estudio" />));

    await screen.findByRole('button', { name: 'Reservar' });
    expect(screen.queryByText(/El comercio va a ver tu nombre/)).toBeNull();
  });

  it('says reservations are not open yet, with no classes, when the shop is not ready', async () => {
    answerRpc({}, false, false);
    await render(withQueries(<BusinessSchedule slug="estudio" />));

    expect(await screen.findByText('Este comercio todavía no abrió las reservas')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Reservar' })).toBeNull();
    expect(screen.queryByText(/Yoga/)).toBeNull();
  });

  it('offers "Deshacer" after a confirmed booking, which cancels it', async () => {
    answerRpc({ data: [{ booking_id: 'b1', status: 'confirmed' }] });
    await render(withQueries(<BusinessSchedule slug="estudio" />));

    await fireEvent.press(await screen.findByRole('button', { name: 'Reservar' }));

    const action = mockToast.mock.calls[0][2];
    expect(action.label).toBe('Deshacer');
    await action.onPress();
    expect(mockRpc).toHaveBeenCalledWith('cancel_booking', { p_booking_id: 'b1' });
  });

  it('explains when the business blocked the student', async () => {
    answerRpc({ error: { message: 'membership_blocked' } });
    await render(withQueries(<BusinessSchedule slug="estudio" />));

    await fireEvent.press(await screen.findByRole('button', { name: 'Reservar' }));

    expect(mockToast).toHaveBeenCalledWith(
      expect.stringMatching(/no acepta reservas tuyas/),
      'error',
    );
  });
});

describe('BusinessSchedule: el profe mirando su propio comercio', () => {
  beforeEach(() => {
    mockRpc.mockReset();
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  it('shows the "Así te ven tus clientes" preview and no book button', async () => {
    answerRpc({}, true);
    await render(withQueries(<BusinessSchedule slug="estudio" />));

    expect(await screen.findByText('Así te ven tus clientes')).toBeTruthy();
    expect(screen.getByText(/Yoga/)).toBeTruthy();
    expect(screen.getByText('Profe: Lu Profe')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Reservar' })).toBeNull();
    expect(screen.queryByText(/Tus créditos/)).toBeNull();
  });
});
