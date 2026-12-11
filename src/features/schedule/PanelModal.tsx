import type { ReactNode } from 'react';
import { Modal, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { layout } from '@/design/tokens';

const BACKDROP = 'rgba(36, 26, 77, 0.45)'; // `ink` at 45%

type Props = {
  children: ReactNode;
  /** Android back button / Escape. */
  onClose: () => void;
};

/** Centered card over a dimmed backdrop; scrolls when the content is taller than the screen. */
export function PanelModal({ children, onClose }: Props) {
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <SafeAreaView className="flex-1" style={{ backgroundColor: BACKDROP }}>
        <ScrollView
          contentContainerClassName="grow items-center justify-center p-4"
          automaticallyAdjustKeyboardInsets
          keyboardShouldPersistTaps="handled"
        >
          <View
            className="w-full gap-3 rounded-card border-2 border-hairline bg-surface p-5"
            style={{ maxWidth: layout.maxContentWidth }}
          >
            {children}
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}
