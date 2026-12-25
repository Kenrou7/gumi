import Ionicons from '@expo/vector-icons/Ionicons';
import { Text, View } from 'react-native';

import { useColors } from '@/design/ThemeProvider';

/** Said before the first booking: that is when the person becomes a client the shop can contact. */
export const DATA_SHARING_TEXT =
  'El comercio va a ver tu nombre, mail y teléfono para contactarte.';

export function DataSharingNotice() {
  const colors = useColors();
  return (
    <View
      accessible
      accessibilityLabel={DATA_SHARING_TEXT}
      className="flex-row items-start gap-2 rounded-card bg-raspberrySoft p-3"
    >
      <Ionicons name="information-circle-outline" size={20} color={colors.ink} accessible={false} />
      <Text className="flex-1 font-body text-caption text-ink">{DATA_SHARING_TEXT}</Text>
    </View>
  );
}
