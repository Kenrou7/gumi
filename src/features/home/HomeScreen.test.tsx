import { render, screen } from '@testing-library/react-native';

import { HomeScreen } from './HomeScreen';

describe('HomeScreen', () => {
  it('shows the Gumi brand as the screen header', async () => {
    await render(<HomeScreen />);

    expect(screen.getByRole('header', { name: 'Gumi' })).toBeTruthy();
  });

  it('explains what the app is for', async () => {
    await render(<HomeScreen />);

    expect(screen.getByText('Tus clases y turnos, en un solo lugar.')).toBeTruthy();
  });
});
