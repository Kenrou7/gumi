import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Linking, Platform } from 'react-native';

import { ToastProvider } from '@/ui/toast/ToastProvider';

import { AddToCalendar } from './AddToCalendar';
import { bookedClassToEvent, googleCalendarUrl } from './calendarEvent';
import { canDownloadFiles, downloadIcs } from './downloadIcs';
import { REMINDER_KEY } from './reminder';

jest.mock('./downloadIcs', () => ({
  canDownloadFiles: jest.fn(() => true),
  downloadIcs: jest.fn(),
}));

const EVENT = bookedClassToEvent({
  bookingId: 'b-9',
  className: 'Yoga',
  businessName: 'Estudio Sol',
  businessAddress: 'Av. Corrientes 1234',
  start: new Date('2026-12-15T19:00:00-03:00'),
  end: new Date('2026-12-15T20:00:00-03:00'),
});

async function renderAndOpen() {
  await render(
    <ToastProvider>
      <AddToCalendar event={EVENT} />
    </ToastProvider>,
  );
  await fireEvent.press(screen.getByRole('button', { name: 'Agregar al calendario' }));
}

describe('AddToCalendar', () => {
  afterEach(() => jest.restoreAllMocks());

  it('opens the Google Calendar template for the class', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await renderAndOpen();

    await fireEvent.press(screen.getByRole('button', { name: 'Google Calendar' }));

    expect(openURL).toHaveBeenCalledWith(googleCalendarUrl(EVENT));
  });

  it('tells the user when Google Calendar cannot be opened', async () => {
    jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('no handler'));
    await renderAndOpen();

    await fireEvent.press(screen.getByRole('button', { name: 'Google Calendar' }));

    await waitFor(() =>
      expect(screen.getByText('No pudimos abrir Google Calendar. Probá de nuevo.')).toBeTruthy(),
    );
  });

  it('shows the options in a modal that closes with the X', async () => {
    await render(
      <ToastProvider>
        <AddToCalendar event={EVENT} />
      </ToastProvider>,
    );
    expect(screen.queryByRole('button', { name: 'Google Calendar' })).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Agregar al calendario' }));
    expect(screen.getByRole('button', { name: 'Google Calendar' })).toBeTruthy();

    await fireEvent.press(screen.getAllByRole('button', { name: 'Cerrar' }).at(-1)!);
    expect(screen.queryByRole('button', { name: 'Google Calendar' })).toBeNull();
  });

  it('hides the .ics download on native apps', async () => {
    await renderAndOpen();

    expect(screen.queryByRole('button', { name: 'Apple u Outlook (.ics)' })).toBeNull();
  });

  describe('reminder hint', () => {
    afterEach(() => AsyncStorage.removeItem(REMINDER_KEY));

    it('tells which reminder to set on the Google event', async () => {
      await AsyncStorage.setItem(REMINDER_KEY, '1440');
      await renderAndOpen();

      expect(await screen.findByText(/cambialo a 1 día antes/)).toBeTruthy();
    });

    it('shows nothing without an alarm', async () => {
      await renderAndOpen();

      expect(screen.queryByText(/Google usa tu aviso por defecto/)).toBeNull();
    });
  });

  describe('on web', () => {
    beforeEach(() => {
      jest.replaceProperty(Platform, 'OS', 'web');
      jest.mocked(canDownloadFiles).mockReturnValue(true);
    });

    it('downloads an .ics file named after the class', async () => {
      await renderAndOpen();

      await fireEvent.press(screen.getByRole('button', { name: 'Apple u Outlook (.ics)' }));

      expect(downloadIcs).toHaveBeenCalledWith(
        expect.stringContaining('SUMMARY:Yoga en Estudio Sol'),
        'yoga-en-estudio-sol.ics',
      );
    });

    it('hides the download when the browser cannot save files', async () => {
      jest.mocked(canDownloadFiles).mockReturnValue(false);
      await renderAndOpen();

      expect(screen.queryByRole('button', { name: 'Apple u Outlook (.ics)' })).toBeNull();
    });
  });
});
