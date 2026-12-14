import { Ionicons } from '@expo/vector-icons';
import { Text, View } from 'react-native';

import { useColors } from '@/design/ThemeProvider';

/** Shown on every legal text that has not been reviewed by a lawyer yet. */
export function DraftNotice() {
  const colors = useColors();
  return (
    <View
      accessibilityRole="alert"
      className="flex-row gap-3 self-stretch rounded-input border-2 border-lemon bg-lemonSoft p-4"
    >
      <Ionicons name="construct-outline" size={22} color={colors.lemon} />
      <View className="shrink gap-1">
        <Text className="font-bodyBold text-body text-lemon">Borrador en revisión legal</Text>
        <Text className="font-body text-small text-lemon">
          Este texto todavía no lo revisó un abogado y puede cambiar antes del lanzamiento.
        </Text>
      </View>
    </View>
  );
}
