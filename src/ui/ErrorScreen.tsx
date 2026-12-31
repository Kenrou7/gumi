import { Platform, Text, View } from 'react-native';

import { Button } from './Button';
import { GummyBlob } from './GummyBlob';

type ErrorScreenProps = {
  /** Native only: tries to render the failed screen again (the web reloads the page instead). */
  onRetry: () => Promise<void> | void;
};

function reloadPage() {
  window.location.reload();
}

function goHome() {
  window.location.assign('/');
}

/**
 * Shown for any error that takes a screen down. It lives outside the app's providers (the root
 * layout itself may have failed), so it uses only plain components and no router or queries.
 */
export function ErrorScreen({ onRetry }: ErrorScreenProps) {
  const isWeb = Platform.OS === 'web';
  return (
    <View className="flex-1 items-center justify-center gap-4 bg-canvas px-6 py-10">
      <GummyBlob size={88} color="lemonSoft" />
      <Text accessibilityRole="header" className="text-center font-heading text-title text-ink">
        Algo salió mal
      </Text>
      <Text className="max-w-measure text-center font-body text-body text-inkSoft">
        No pudimos mostrar esta pantalla. Probá de nuevo; si sigue pasando, volvé al inicio.
      </Text>
      <View className="items-center gap-3">
        <Button
          label="Volver a cargar"
          icon="refresh"
          onPress={isWeb ? reloadPage : () => void onRetry()}
        />
        {isWeb ? <Button label="Ir al inicio" variant="secondary" onPress={goHome} /> : null}
      </View>
    </View>
  );
}
