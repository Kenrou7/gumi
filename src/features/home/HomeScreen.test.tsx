import { fireEvent, render, screen } from '@testing-library/react-native';

import { HomeScreen } from './HomeScreen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));

describe('HomeScreen', () => {
  beforeEach(() => mockPush.mockClear());

  it('shows the Gumi brand as the screen header', async () => {
    await render(<HomeScreen />);

    expect(screen.getByRole('header', { name: 'Gumi' })).toBeTruthy();
  });

  it('explains what the app is for', async () => {
    await render(<HomeScreen />);

    expect(screen.getByText('Tus clases y turnos, en un solo lugar.')).toBeTruthy();
  });

  it.each([
    ['Entrar como alumno', '/alumno'],
    ['Entrar como profe', '/profe'],
  ])('"%s" opens %s', async (label, path) => {
    await render(<HomeScreen />);

    await fireEvent.press(screen.getByRole('button', { name: label }));

    expect(mockPush).toHaveBeenCalledWith(path);
  });

  it.each([
    ['Términos y condiciones', '/terminos'],
    ['Política de privacidad', '/privacidad'],
  ])('links to "%s"', async (label, path) => {
    await render(<HomeScreen />);

    await fireEvent.press(screen.getByRole('link', { name: label }));

    expect(mockPush).toHaveBeenCalledWith(path);
  });
});
