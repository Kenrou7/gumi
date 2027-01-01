import type { ReactNode } from 'react';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { ClassViewToggle } from '@/features/classView/ClassViewToggle';
import type { ViewMode } from '@/features/classView/viewMode';
import { IconButton } from '@/ui/IconButton';
import { MenuRow } from '@/ui/MenuRow';

import { PanelModal } from './PanelModal';

type Props = {
  view: ViewMode;
  onViewChange: (view: ViewMode) => void;
  /** The "Todas ▾" filter, only for accounts that give and take classes. */
  filter: ReactNode;
  /** Previous / next / today. Sits in the bar on wide screens and on its own line on phones. */
  nav: ReactNode;
  wide: boolean;
  /** Singular and plural of what is booked, for the history label ("Historial de clases"). */
  historyLabel: string;
  onClosedDays: () => void;
  onHistory: () => void;
};

/** View switch, filter and the rarely used actions; a "⋮" menu on phones, icons on wide screens. */
export function AgendaToolbar({
  view,
  onViewChange,
  filter,
  nav,
  wide,
  historyLabel,
  onClosedDays,
  onHistory,
}: Props) {
  const [menuOpen, setMenuOpen] = useState(false);
  const choose = (action: () => void) => () => {
    setMenuOpen(false);
    action();
  };

  return (
    <View className="gap-2 self-stretch">
      <View className="flex-row flex-wrap items-center gap-2 self-stretch">
        <ClassViewToggle value={view} onChange={onViewChange} />
        {filter}
        {wide ? <View className="min-w-navLabel flex-1">{nav}</View> : <View className="flex-1" />}
        {wide ? (
          <>
            <IconButton icon="calendar-remove" label="Días cerrados" onPress={onClosedDays} />
            <IconButton icon="time-outline" label={historyLabel} onPress={onHistory} />
          </>
        ) : (
          <IconButton
            icon="ellipsis-vertical"
            label="Más opciones de la agenda"
            onPress={() => setMenuOpen(true)}
          />
        )}
      </View>
      {wide ? null : nav}
      {menuOpen ? (
        <PanelModal onClose={() => setMenuOpen(false)}>
          <Text accessibilityRole="header" className="font-bodyBold text-lead text-ink">
            Agenda
          </Text>
          <MenuRow icon="calendar-outline" label="Días cerrados" onPress={choose(onClosedDays)} />
          <MenuRow icon="time-outline" label={historyLabel} onPress={choose(onHistory)} />
        </PanelModal>
      ) : null}
    </View>
  );
}
