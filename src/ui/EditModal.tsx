import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { PanelModal } from '@/features/schedule/PanelModal';

import { Button } from './Button';

type EditModalProps = {
  title: string;
  children: ReactNode;
  /** Validates and saves; the caller closes the modal only when it worked. */
  onAccept: () => void;
  /** Discards the edits and closes: Cancelar, backdrop, Escape and the Android back button. */
  onCancel: () => void;
  busy?: boolean;
  /** Unsaved edits: dismissing by tapping outside asks before throwing them away. */
  dirty?: boolean;
};

/** The edit form of a section, in a modal. Errors show next to each field, inside the modal. */
export function EditModal({
  title,
  children,
  onAccept,
  onCancel,
  busy = false,
  dirty = false,
}: EditModalProps) {
  return (
    <PanelModal onClose={busy ? () => undefined : onCancel} dirty={dirty}>
      <Text accessibilityRole="header" className="font-heading text-title text-ink">
        {title}
      </Text>
      {children}
      <View className="flex-row flex-wrap gap-2">
        <Button label="Aceptar" loading={busy} onPress={onAccept} />
        <Button label="Cancelar" variant="ghost" disabled={busy} onPress={onCancel} />
      </View>
    </PanelModal>
  );
}
