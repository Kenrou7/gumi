import { fireEvent, render, screen } from '@testing-library/react-native';

import { Avatar } from './Avatar';
import { BusinessLogo } from './BusinessLogo';

const ORIGINAL_URL = process.env.EXPO_PUBLIC_SUPABASE_URL;

beforeEach(() => {
  process.env.EXPO_PUBLIC_SUPABASE_URL = 'http://supabase.test';
});
afterEach(() => {
  process.env.EXPO_PUBLIC_SUPABASE_URL = ORIGINAL_URL;
});

describe('enlargeable Avatar', () => {
  it('opens the photo big and closes it', async () => {
    await render(<Avatar fullName="Ana Pérez" path="u1/a.jpg" enlargeable />);

    await fireEvent.press(
      screen.getByRole('imagebutton', { name: 'Ver foto de Ana Pérez en grande' }),
    );
    expect(screen.getByRole('header', { name: 'Ana Pérez' })).toBeTruthy();

    await fireEvent.press(screen.getAllByRole('button', { name: 'Cerrar' }).at(-1)!);
    expect(screen.queryByRole('header', { name: 'Ana Pérez' })).toBeNull();
  });

  it('is not tappable without a photo (initials only)', async () => {
    await render(<Avatar fullName="Ana Pérez" path={null} enlargeable />);

    expect(screen.queryByRole('imagebutton')).toBeNull();
  });

  it('is not tappable unless asked to', async () => {
    await render(<Avatar fullName="Ana Pérez" path="u1/a.jpg" />);

    expect(screen.queryByRole('imagebutton')).toBeNull();
  });
});

describe('enlargeable BusinessLogo', () => {
  it('opens the logo big', async () => {
    await render(<BusinessLogo name="Estudio Gumi" slug="gumi" path="b1/l.jpg" enlargeable />);

    await fireEvent.press(
      screen.getByRole('imagebutton', { name: 'Ver logo de Estudio Gumi en grande' }),
    );

    expect(screen.getByRole('header', { name: 'Estudio Gumi' })).toBeTruthy();
  });

  it('does nothing without a logo', async () => {
    await render(<BusinessLogo name="Estudio Gumi" slug="gumi" enlargeable />);

    expect(screen.queryByRole('imagebutton')).toBeNull();
  });
});
