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

let bookingMode = 'fixed';

function answerRpc(
  bookResult: { data?: unknown; error?: { message: string } | null },
  isStaff = false,
  bookingsOpen = true,
  memberOf: string[] = [],
  myBookings: unknown[] = [],
  scheduleRow: Record<string, unknown> = SESSION_ROW,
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
        return Promise.resolve({ data: [scheduleRow], error: null });
      case 'get_business_booking_mode_by_slug':
        return Promise.resolve({ data: bookingMode, error: null });
      case 'get_public_prices':
        return Promise.resolve({ data: [], error: null });
      case 'get_my_credits':
        return Promise.resolve({ data: 0, error: null });
      case 'get_my_payment_requests':
      case 'get_checkout_payment_info':
        return Promise.resolve({ data: [], error: null });
      case 'get_my_bookings':
        return Promise.resolve({ data: myBookings, error: null });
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

  it('says what the shop will see next to the Reservar buttons, also for existing clients', async () => {
    answerRpc({}, false, true, ['estudio']);
    await render(withQueries(<BusinessSchedule slug="estudio" />));

    await screen.findByRole('button', { name: 'Reservar' });
    expect(
      screen.getByText('El comercio va a ver tu nombre, mail y teléfono para contactarte.'),
    ).toBeTruthy();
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

const MY_BOOKING_ROW = {
  booking_id: 'b9',
  session_id: 's1',
  title: 'Yoga',
  starts_at: IN_TWO_DAYS.toISOString(),
  ends_at: new Date(IN_TWO_DAYS.getTime() + 60 * 60 * 1000).toISOString(),
  status: 'confirmed',
  session_cancelled: false,
  instructor_name: 'Lu Profe',
  instructor_avatar_path: null,
  business_name: 'Estudio',
  business_address: '',
  cancel_deadline: new Date(IN_TWO_DAYS.getTime() - 60 * 60 * 1000).toISOString(),
  seats: 1,
  companion_name: null,
  max_seats: 1,
  undo_deadline: null,
};

describe('BusinessSchedule: mis próximos turnos', () => {
  beforeEach(() => {
    mockRpc.mockReset();
    mockToast.mockReset();
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  it('shows what I booked above the list and does not repeat it as bookable', async () => {
    const booked = { ...SESSION_ROW, booked_by_me: true, my_booking_status: 'confirmed' };
    answerRpc({}, false, true, ['estudio'], [MY_BOOKING_ROW], booked);
    await render(withQueries(<BusinessSchedule slug="estudio" />));

    // The test shop has the neutral words, hence "reservas".
    expect(await screen.findByText('Tus próximas reservas')).toBeTruthy();
    // Once in "Tus próximas reservas"; the list below doesn't draw it again.
    expect(screen.getAllByText('Yoga')).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'Reservar' })).toBeNull();
  });

  it('is not shown without bookings', async () => {
    answerRpc({}, false, true, ['estudio']);
    await render(withQueries(<BusinessSchedule slug="estudio" />));

    await screen.findByRole('button', { name: 'Reservar' });
    expect(screen.queryByText('Tus próximas reservas')).toBeNull();
  });

  it('cancels from the icon with the same confirmation as Mis turnos', async () => {
    const booked = { ...SESSION_ROW, booked_by_me: true, my_booking_status: 'confirmed' };
    mockRpc.mockReset();
    answerRpc({}, false, true, ['estudio'], [MY_BOOKING_ROW], booked);
    const base = mockRpc.getMockImplementation()!;
    mockRpc.mockImplementation((name: string, args: unknown) =>
      name === 'cancel_booking' ? Promise.resolve({ data: null, error: null }) : base(name, args),
    );
    await render(withQueries(<BusinessSchedule slug="estudio" />));

    await fireEvent.press(await screen.findByRole('button', { name: 'Cancelar Yoga' }));
    // The confirmation is a modal with its own title and a close button.
    expect(screen.getByRole('header', { name: 'Cancelar Yoga' })).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'Cerrar' }).length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'No, dejarla' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Sí, cancelar' }));

    expect(mockRpc).toHaveBeenCalledWith('cancel_booking', { p_booking_id: 'b9' });
  });
});

describe('BusinessSchedule: el profe mirando su propio comercio', () => {
  beforeEach(() => {
    mockRpc.mockReset();
    bookingMode = 'fixed';
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  it('with free hours, lists the classes that stayed apart from the usual schedule', async () => {
    bookingMode = 'free';
    answerRpc({});
    await render(withQueries(<BusinessSchedule slug="estudio" />));

    expect(await screen.findByText('Reservas que siguen en pie')).toBeTruthy();
    expect(screen.queryByText('Próximos horarios')).toBeNull();
  });

  it('with free hours and no classes left, shows no schedule block at all', async () => {
    bookingMode = 'free';
    answerRpc({}, false, true, [], [], { ...SESSION_ROW, cancelled: true });
    await render(withQueries(<BusinessSchedule slug="estudio" />));

    expect(await screen.findByText(/Estudio/)).toBeTruthy();
    expect(screen.queryByText('Próximos horarios')).toBeNull();
    expect(screen.queryByText(/Todavía no hay/)).toBeNull();
  });

  it('shows the "Así te ven tus clientes" preview and no book button', async () => {
    answerRpc({}, true);
    await render(withQueries(<BusinessSchedule slug="estudio" />));

    expect(await screen.findByText('Así te ven tus clientes')).toBeTruthy();
    expect(screen.getByText(/Yoga/)).toBeTruthy();
    expect(screen.getByText('Con Lu Profe')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Reservar' })).toBeNull();
    expect(screen.queryByText(/Tus créditos/)).toBeNull();
  });
});
