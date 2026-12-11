import { fireEvent, render, screen } from '@testing-library/react-native';

import { BusinessSchedule } from './PublicBusinessScreen';

const mockRpc = jest.fn();
const mockToast = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
  useLocalSearchParams: () => ({}),
}));
jest.mock('@/lib/supabase/client', () => ({ getSupabase: () => ({ rpc: mockRpc }) }));
jest.mock('@/features/auth/AuthProvider', () => ({
  useAuth: () => ({ access: { status: 'ready', role: 'alumno' } }),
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
  booked_by_me: false,
  my_booking_status: null,
};

function answerRpc(bookResult: { data?: unknown; error?: { message: string } | null }) {
  mockRpc.mockImplementation((name: string) => {
    switch (name) {
      case 'get_public_business':
        return Promise.resolve({
          data: [{ name: 'Estudio', address: null, contact_phone: null, description: null }],
          error: null,
        });
      case 'get_public_schedule':
        return Promise.resolve({ data: [SESSION_ROW], error: null });
      case 'get_public_prices':
        return Promise.resolve({ data: [], error: null });
      case 'get_my_credits':
        return Promise.resolve({ data: 0, error: null });
      case 'get_my_payment_requests':
        return Promise.resolve({ data: [], error: null });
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
    answerRpc({ data: [{ booking_id: 'b1', status: 'pending' }] });
    await render(<BusinessSchedule slug="estudio" />);

    await fireEvent.press(await screen.findByRole('button', { name: 'Reservar' }));

    expect(mockRpc).toHaveBeenCalledWith('book_session', { p_session_id: 's1' });
    expect(mockRpc).not.toHaveBeenCalledWith('join_business', expect.anything());
    expect(mockToast).toHaveBeenCalledWith(expect.stringMatching(/^Lugar guardado/), 'success');
  });

  it('explains when the business blocked the student', async () => {
    answerRpc({ error: { message: 'membership_blocked' } });
    await render(<BusinessSchedule slug="estudio" />);

    await fireEvent.press(await screen.findByRole('button', { name: 'Reservar' }));

    expect(mockToast).toHaveBeenCalledWith(
      expect.stringMatching(/no acepta reservas tuyas/),
      'error',
    );
  });
});
