import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { takeTeachIntent } from '@/features/auth/teachIntent';

import { HomeScreen } from './HomeScreen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('@/features/auth/AuthProvider', () => ({
  useAuth: () => ({ access: { status: 'signedOut' } }),
}));

describe('HomeScreen', () => {
  beforeEach(() => mockPush.mockClear());

  it('shows the Gumi brand as the screen header', async () => {
    await render(<HomeScreen />);

    expect(screen.getByRole('header', { name: 'Gumi' })).toBeTruthy();
  });

  it('explains what the app is for', async () => {
    await render(<HomeScreen />);

    expect(screen.getByText('Tus reservas, en un solo lugar.')).toBeTruthy();
  });

  it('"Ingresar" opens the sign-in screen', async () => {
    await render(<HomeScreen />);

    await fireEvent.press(screen.getByRole('button', { name: 'Ingresar' }));

    expect(mockPush).toHaveBeenCalledWith('/ingresar');
  });

  it('invites teachers to open a business, through sign-in with the teaching answer saved', async () => {
    await AsyncStorage.clear();
    await render(<HomeScreen />);

    await fireEvent.press(screen.getByRole('link', { name: 'Abrí tu comercio gratis' }));

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/ingresar'));
    await expect(takeTeachIntent()).resolves.toBe(true);
  });

  it.each([
    ['Términos y condiciones', '/terminos'],
    ['Política de privacidad', '/privacidad'],
    ['Explorá comercios', '/explorar'],
    ['Botón de baja', '/baja'],
    ['Botón de arrepentimiento', '/arrepentimiento'],
  ])('links to "%s"', async (label, path) => {
    await render(<HomeScreen />);

    await fireEvent.press(screen.getByRole('link', { name: label }));

    expect(mockPush).toHaveBeenCalledWith(path);
  });
});
