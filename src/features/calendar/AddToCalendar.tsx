import { useState } from 'react';
import { Linking, Platform, Text, View } from 'react-native';

import { PanelModal } from '@/features/schedule/PanelModal';
import { Button } from '@/ui/Button';
import { ModalHeader } from '@/ui/ModalHeader';
import { useToast } from '@/ui/toast/ToastProvider';

import { googleCalendarUrl, type CalendarEvent } from './calendarEvent';
import { canDownloadFiles, downloadIcs } from './downloadIcs';
import { buildIcs, icsFileName } from './ics';
import { googleReminderHint, reminderMinutes, useReminder } from './reminder';

type AddToCalendarProps = {
  event: CalendarEvent;
};

/**
 * "Agregar al calendario" for a booked class: Google Calendar link everywhere,
 * plus an .ics download for Apple Calendar / Outlook where files can be saved (web).
 */
export function AddToCalendar({ event }: AddToCalendarProps) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [reminder] = useReminder();
  const hint = googleReminderHint(reminder);
  const offersIcs = Platform.OS === 'web' && canDownloadFiles();

  async function openGoogle() {
    try {
      await Linking.openURL(googleCalendarUrl(event));
      setOpen(false);
    } catch {
      toast('No pudimos abrir Google Calendar. Probá de nuevo.', 'error');
    }
  }

  function saveIcs() {
    downloadIcs(buildIcs(event, new Date(), reminderMinutes(reminder)), icsFileName(event));
    setOpen(false);
    toast('Descargamos el turno. Abrilo para sumarlo a tu calendario.', 'success');
  }

  return (
    <View className="gap-2">
      <Button label="Agregar al calendario" variant="ghost" onPress={() => setOpen(true)} />
      {open ? (
        <PanelModal onClose={() => setOpen(false)}>
          <ModalHeader title="Agregar al calendario" onClose={() => setOpen(false)} />
          <View className="flex-row flex-wrap gap-2">
            <Button label="Google Calendar" variant="secondary" onPress={() => void openGoogle()} />
            {offersIcs ? (
              <Button
                label="Apple u Outlook (.ics)"
                variant="secondary"
                accessibilityHint="Descarga un archivo para abrir en tu calendario."
                onPress={saveIcs}
              />
            ) : null}
          </View>
          {hint ? <Text className="font-body text-caption text-inkSoft">{hint}</Text> : null}
        </PanelModal>
      ) : null}
    </View>
  );
}
