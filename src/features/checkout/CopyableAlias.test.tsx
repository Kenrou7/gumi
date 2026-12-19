import { act, fireEvent, render, screen } from '@testing-library/react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Clipboard from 'expo-clipboard';

import { ToastProvider } from '@/ui/toast/ToastProvider';

import { COPIED_ICON_MS, CopyableAlias } from './CopyableAlias';

jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn() }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const setString = jest.mocked(Clipboard.setStringAsync);

async function renderAlias() {
  await render(
    <ToastProvider>
      <CopyableAlias value="gumi.estudio" />
    </ToastProvider>,
  );
}

// An icon font renders as one private-use character: look for the glyph of the icon name.
function showsGlyph(name: 'checkmark' | 'copy-outline'): boolean {
  const code = Ionicons.glyphMap[name];
  const glyph = typeof code === 'number' ? String.fromCodePoint(code) : code;
  return JSON.stringify(screen.toJSON()).includes(glyph);
}

const copyButton = () => screen.getByRole('button', { name: 'Copiar alias' });

describe('CopyableAlias', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    setString.mockReset();
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('copies exactly the alias, says so, and shows a check for a moment', async () => {
    setString.mockResolvedValue(true);
    await renderAlias();

    await fireEvent.press(copyButton());

    expect(setString).toHaveBeenCalledWith('gumi.estudio');
    expect(await screen.findByText('Copiamos el alias.')).toBeTruthy();
    expect(showsGlyph('checkmark')).toBe(true);

    await act(async () => {
      jest.advanceTimersByTime(COPIED_ICON_MS);
    });
    expect(showsGlyph('checkmark')).toBe(false);
    expect(showsGlyph('copy-outline')).toBe(true);
  });

  it('shows the error notice when the clipboard throws', async () => {
    setString.mockRejectedValue(new Error('denied'));
    await renderAlias();

    await fireEvent.press(copyButton());

    expect(
      await screen.findByText('No pudimos copiar el alias. Mantenelo apretado para copiarlo.'),
    ).toBeTruthy();
    expect(showsGlyph('checkmark')).toBe(false);
  });

  it('shows the error notice when the clipboard refuses the text', async () => {
    setString.mockResolvedValue(false);
    await renderAlias();

    await fireEvent.press(copyButton());

    expect(await screen.findByText(/No pudimos copiar el alias/)).toBeTruthy();
  });
});
