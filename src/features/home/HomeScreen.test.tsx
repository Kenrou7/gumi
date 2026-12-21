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

  it('"Ingresar" opens the sign-in screen', async () => {
    await render(<HomeScreen />);

    await fireEvent.press(screen.getByRole('button', { name: 'Ingresar' }));

    expect(mockPush).toHaveBeenCalledWith('/ingresar');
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
