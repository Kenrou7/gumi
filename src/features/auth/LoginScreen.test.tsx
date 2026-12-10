import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { LoginScreen } from './LoginScreen';
import * as authApi from './authApi';

jest.mock('@/lib/supabase/client', () => ({ getSupabase: () => ({}) }));
jest.mock('./authApi', () => ({
  isGoogleSignInAvailable: jest.fn(() => false),
  sendLoginCode: jest.fn(),
  verifyLoginCode: jest.fn(),
  signInWithGoogle: jest.fn(),
}));

const api = jest.mocked(authApi);

describe('LoginScreen', () => {
  beforeEach(() => jest.clearAllMocks());

  it('rejects an invalid email without calling the server', async () => {
    await render(<LoginScreen />);
    await fireEvent.changeText(screen.getByLabelText('Email'), 'ana');
    await fireEvent.press(screen.getByRole('button', { name: 'Enviarme el código' }));

    expect(screen.getByText(/Revisá el email/)).toBeTruthy();
    expect(api.sendLoginCode).not.toHaveBeenCalled();
  });

  it('goes email -> code -> verifies the 6 digits', async () => {
    api.sendLoginCode.mockResolvedValue();
    api.verifyLoginCode.mockResolvedValue();
    await render(<LoginScreen />);

    await fireEvent.changeText(screen.getByLabelText('Email'), 'ana@gumi.test');
    await fireEvent.press(screen.getByRole('button', { name: 'Enviarme el código' }));
    await waitFor(() => expect(screen.getByLabelText('Código')).toBeTruthy());

    const enter = screen.getByRole('button', { name: 'Entrar' });
    expect(enter).toBeDisabled();
    await fireEvent.changeText(screen.getByLabelText('Código'), '123 456');
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));

    await waitFor(() =>
      expect(api.verifyLoginCode).toHaveBeenCalledWith(
        expect.anything(),
        'ana@gumi.test',
        '123456',
      ),
    );
  });

  it('shows a friendly message for a wrong or expired code', async () => {
    api.sendLoginCode.mockResolvedValue();
    api.verifyLoginCode.mockRejectedValue(new Error('Token has expired or is invalid'));
    await render(<LoginScreen />);
    await fireEvent.changeText(screen.getByLabelText('Email'), 'ana@gumi.test');
    await fireEvent.press(screen.getByRole('button', { name: 'Enviarme el código' }));
    await waitFor(() => expect(screen.getByLabelText('Código')).toBeTruthy());

    await fireEvent.changeText(screen.getByLabelText('Código'), '000000');
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));

    await waitFor(() => expect(screen.getByText(/no es correcto o ya venció/)).toBeTruthy());
  });

  it('keeps Google disabled until it is configured', async () => {
    await render(<LoginScreen />);

    expect(screen.getByRole('button', { name: 'Continuar con Google' })).toBeDisabled();
  });

  it('enables Google when configured', async () => {
    api.isGoogleSignInAvailable.mockReturnValue(true);
    await render(<LoginScreen />);

    expect(screen.getByRole('button', { name: 'Continuar con Google' })).toBeEnabled();
  });
});
