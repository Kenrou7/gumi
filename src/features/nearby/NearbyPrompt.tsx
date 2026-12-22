import Ionicons from '@expo/vector-icons/Ionicons';
import { Text, View } from 'react-native';

import { useColors } from '@/design/ThemeProvider';
import { IconButton } from '@/ui/IconButton';

import { useUserLocation, type UserLocationState } from './userLocation';

/** Said wherever distances show, so nobody wonders where their position goes. */
export const PRIVACY_NOTE = 'Tu ubicación se usa solo en tu dispositivo: no se guarda ni se envía.';

/** What to tell the person when the position could not be read; null when there is nothing wrong. */
export function problemMessage(status: UserLocationState['status']): string | null {
  if (status === 'denied') {
    return 'No pudimos usar tu ubicación porque no diste permiso. Habilitalo en el navegador o en los ajustes del teléfono y probá de nuevo.';
  }
  if (status === 'unavailable') {
    return 'No pudimos obtener tu ubicación ahora. Probá de nuevo en un rato.';
  }
  return null;
}

/**
 * Asks for the position only when tapped (never on opening a screen). Once known it just says the
 * distances are approximate and stay on the device.
 */
export function NearbyPrompt() {
  const colors = useColors();
  const { location, status, request } = useUserLocation();
  const problem = problemMessage(status);

  if (location) {
    return (
      <View className="flex-row items-start gap-1">
        <Ionicons aria-hidden name="navigate-outline" size={16} color={colors.inkSoft} />
        <Text className="shrink font-body text-caption text-inkSoft">
          Distancias aproximadas. {PRIVACY_NOTE}
        </Text>
      </View>
    );
  }
  return (
    <View className="gap-1">
      <View className="flex-row items-center gap-2">
        <IconButton
          icon="locate-outline"
          label={problem ? 'Probar de nuevo' : 'Usar mi ubicación'}
          disabled={status === 'asking'}
          onPress={request}
        />
        <Text className="shrink font-body text-caption text-inkSoft">{PRIVACY_NOTE}</Text>
      </View>
      {problem ? (
        <Text accessibilityRole="alert" className="font-body text-small text-ink">
          {problem}
        </Text>
      ) : null}
    </View>
  );
}
