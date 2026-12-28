import { useState } from 'react';
import { Text, View } from 'react-native';

import { Button } from '@/ui/Button';
import { EditModal } from '@/ui/EditModal';
import { IconButton } from '@/ui/IconButton';
import { TimeField } from '@/ui/TimeField';

import { sortWindows, validateWindows, type Window } from './availabilityLogic';

type Props = {
  /** "viernes": lowercase, it goes inside a sentence. */
  dayName: string;
  windows: readonly Window[];
  busy: boolean;
  onSave: (windows: Window[]) => void;
  onCancel: () => void;
};

const sameWindows = (a: readonly Window[], b: readonly Window[]) =>
  a.length === b.length && a.every((w, i) => w.start === b[i]?.start && w.end === b[i]?.end);

/** The windows of one weekday: time boxes per window, add and remove, overlaps flagged. */
export function WeekdayModal({ dayName, windows, busy, onSave, onCancel }: Props) {
  const [draft, setDraft] = useState<Window[]>(() => sortWindows(windows));
  const [showErrors, setShowErrors] = useState(false);
  const errors = validateWindows(draft);

  function change(index: number, patch: Partial<Window>) {
    setDraft(draft.map((w, i) => (i === index ? { ...w, ...patch } : w)));
  }

  function accept() {
    if (Object.keys(errors).length > 0) return setShowErrors(true);
    onSave(sortWindows(draft));
  }

  return (
    <EditModal
      title={`Franjas del ${dayName}`}
      busy={busy}
      dirty={!sameWindows(draft, sortWindows(windows))}
      onAccept={accept}
      onCancel={onCancel}
    >
      {draft.length === 0 ? (
        <Text className="font-body text-caption text-inkSoft">
          Sin franjas: ese día no se atiende. Ejemplo: de 8:00 a 9:00 y de 16:00 a 20:00.
        </Text>
      ) : null}
      {draft.map((window, index) => (
        <View key={index} className="gap-1 self-stretch">
          <View className="flex-row flex-wrap items-end gap-3">
            <TimeField
              label={`Desde, franja ${index + 1}`}
              value={window.start}
              onChange={(start) => change(index, { start })}
            />
            <TimeField
              label={`Hasta, franja ${index + 1}`}
              value={window.end}
              onChange={(end) => change(index, { end })}
            />
            <IconButton
              icon="trash-outline"
              label={`Quitar la franja ${index + 1}`}
              onPress={() => setDraft(draft.filter((_, i) => i !== index))}
            />
          </View>
          {showErrors && errors[index] ? (
            <Text accessibilityLiveRegion="polite" className="font-body text-caption text-danger">
              {errors[index]}
            </Text>
          ) : null}
        </View>
      ))}
      <Button
        label="Agregar franja"
        icon="add"
        variant="secondary"
        onPress={() => setDraft([...draft, { start: '', end: '' }])}
      />
    </EditModal>
  );
}
