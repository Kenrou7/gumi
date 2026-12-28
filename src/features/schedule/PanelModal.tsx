import type { ReactNode } from 'react';
import { Alert, Modal, Platform, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useMotion } from '@/design/MotionProvider';
import { useTheme } from '@/design/ThemeProvider';
import { layout } from '@/design/tokens';

const BACKDROP = 'rgba(36, 26, 77, 0.45)'; // `ink` at 45%
const DISCARD_TITLE = '¿Descartar los cambios?';
const DISCARD_MESSAGE = 'Si cerrás ahora, perdés lo que cargaste.';

type Props = {
  children: ReactNode;
  /** Closes the modal: backdrop tap, Android back button, Escape. */
  onClose: () => void;
  /** Unsaved edits inside: dismissing asks before throwing them away. */
  dirty?: boolean;
};

export function confirmDiscard(onDiscard: () => void) {
  if (Platform.OS === 'web') {
    if (window.confirm(`${DISCARD_TITLE}\n${DISCARD_MESSAGE}`)) onDiscard();
    return;
  }
  Alert.alert(DISCARD_TITLE, DISCARD_MESSAGE, [
    { text: 'Seguir editando', style: 'cancel' },
    { text: 'Descartar', style: 'destructive', onPress: onDiscard },
  ]);
}

/** Centered card over a dimmed backdrop; scrolls when the content is taller than the screen. */
export function PanelModal({ children, onClose, dirty = false }: Props) {
  const requestClose = () => (dirty ? confirmDiscard(onClose) : onClose());
  const { style: themeStyle } = useTheme();
  const { reduced } = useMotion();

  return (
    // A Modal renders outside the root view, so it brings the color variables itself.
    <Modal transparent animationType={reduced ? 'none' : 'fade'} onRequestClose={requestClose}>
      <SafeAreaView className="flex-1" style={[themeStyle, { backgroundColor: BACKDROP }]}>
        <ScrollView
          contentContainerClassName="grow"
          automaticallyAdjustKeyboardInsets
          keyboardShouldPersistTaps="handled"
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cerrar"
            onPress={requestClose}
            className="grow items-center justify-center p-4"
          >
            {/* Swallows taps so only the dimmed area around the card closes the modal. */}
            <Pressable
              accessible={false}
              focusable={false}
              className="w-full"
              style={{ maxWidth: layout.maxContentWidth }}
            >
              <View className="w-full gap-3 rounded-card border-2 border-hairline bg-surface p-5">
                {children}
              </View>
            </Pressable>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}
