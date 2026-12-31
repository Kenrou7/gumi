import { useState } from 'react';
import { Text, View } from 'react-native';

import { DateField } from '@/ui/DateField';
import { EditModal } from '@/ui/EditModal';
import { SegmentedControl } from '@/ui/SegmentedControl';
import { TimeField } from '@/ui/TimeField';

import {
  exceptionConflict,
  validateExceptionDraft,
  type AvailabilityException,
  type ExceptionDraft,
  type ExceptionErrors,
  type ExceptionKind,
} from './availabilityLogic';

type Props = {
  todayIso: string;
  /** What is already saved: the conflict checks read it before asking the database. */
  existing: readonly AvailabilityException[];
  busy: boolean;
  onSave: (draft: ExceptionDraft) => void;
  onCancel: () => void;
};

const KIND_OPTIONS: { value: ExceptionKind; label: string }[] = [
  { value: 'closed', label: 'Día cerrado' },
  { value: 'extra', label: 'Franja extra' },
];

/** Adds an exception to the weekly windows: a closed day, or an extra window on one date. */
export function ExceptionModal({ todayIso, existing, busy, onSave, onCancel }: Props) {
  const [draft, setDraft] = useState<ExceptionDraft>({
    day: '',
    kind: 'closed',
    window: { start: '', end: '' },
  });
  const [errors, setErrors] = useState<ExceptionErrors>({});
  const [conflict, setConflict] = useState<string | null>(null);

  function accept() {
    const found = validateExceptionDraft(draft, todayIso);
    const clash = Object.keys(found).length === 0 ? exceptionConflict(draft, existing) : null;
    setErrors(found);
    setConflict(clash);
    if (Object.keys(found).length === 0 && !clash) onSave(draft);
  }

  return (
    <EditModal
      title="Excepción por fecha"
      busy={busy}
      dirty={draft.day !== '' || draft.window.start !== '' || draft.window.end !== ''}
      onAccept={accept}
      onCancel={onCancel}
    >
      <SegmentedControl
        label="Tipo de excepción"
        options={KIND_OPTIONS}
        value={draft.kind}
        onChange={(kind) => {
          setDraft({ ...draft, kind });
          setErrors({});
          setConflict(null);
        }}
      />
      <DateField
        label="Día"
        value={draft.day}
        minDay={todayIso}
        startDay={todayIso}
        error={errors.day}
        onChange={(day) => setDraft({ ...draft, day })}
      />
      {draft.kind === 'extra' ? (
        <View className="flex-row flex-wrap gap-3">
          <TimeField
            label="Desde"
            value={draft.window.start}
            error={errors.start}
            onChange={(start) => setDraft({ ...draft, window: { ...draft.window, start } })}
          />
          <TimeField
            label="Hasta"
            value={draft.window.end}
            error={errors.end}
            onChange={(end) => setDraft({ ...draft, window: { ...draft.window, end } })}
          />
        </View>
      ) : null}
      <Text className="font-body text-caption text-inkSoft">
        {draft.kind === 'closed'
          ? 'Ese día no se atiende, aunque la semana tenga franjas.'
          : 'Se suma a las franjas de la semana solo ese día.'}
      </Text>
      {conflict ? (
        <Text accessibilityLiveRegion="polite" className="font-body text-caption text-danger">
          {conflict}
        </Text>
      ) : null}
    </EditModal>
  );
}
