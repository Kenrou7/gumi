import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, Text } from 'react-native';

import { useColors } from '@/design/ThemeProvider';
import { PanelModal } from '@/features/schedule/PanelModal';
import { ModalHeader } from '@/ui/ModalHeader';
import { SegmentedControl } from '@/ui/SegmentedControl';

import { AGENDA_FILTER_OPTIONS, type AgendaFilter } from './agendaLogic';

// react-native-web forwards `title` to the DOM, which gives the hover description on web.
const hoverTitle = (title: string) => ({ title }) as object;

/** "Todas ▾" dropdown (Todas / Doy / Tomo); only rendered when the account has both kinds of classes. */
export function AgendaFilterControl({
  value,
  onChange,
}: {
  value: AgendaFilter;
  onChange: (filter: AgendaFilter) => void;
}) {
  const colors = useColors();
  const [open, setOpen] = useState(false);
  const current = AGENDA_FILTER_OPTIONS.find((option) => option.value === value);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Qué reservas ver: ${current?.label}`}
        onPress={() => setOpen(true)}
        className="min-h-touch flex-row items-center gap-1 rounded-pill bg-raspberrySoft px-4"
        {...hoverTitle('Qué reservas ver')}
      >
        <Text className="font-bodyBold text-body text-raspberry">{current?.label}</Text>
        <Ionicons name="chevron-down" size={18} color={colors.raspberry} />
      </Pressable>
      {open ? (
        <PanelModal onClose={() => setOpen(false)}>
          <ModalHeader title="Qué reservas ver" onClose={() => setOpen(false)} />
          <SegmentedControl
            label="Qué reservas ver"
            options={AGENDA_FILTER_OPTIONS}
            value={value}
            onChange={(next) => {
              onChange(next);
              setOpen(false);
            }}
          />
        </PanelModal>
      ) : null}
    </>
  );
}
