import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, Text, View } from 'react-native';

import { colors, sizes } from '@/design/tokens';

type ReadFieldProps = {
  label: string;
  /** Already-loaded value shown as plain text; empty shows the placeholder. */
  value: string;
  placeholder?: string;
  onEdit: () => void;
};

// react-native-web forwards `title` to the DOM, which gives the hover description on web.
const hoverTitle = (title: string) => ({ title }) as object;

/** A saved value as text, with a pencil that switches it to edit mode (avoids accidental edits). */
export function ReadField({ label, value, placeholder = 'Sin cargar', onEdit }: ReadFieldProps) {
  const editLabel = `Editar ${label.toLowerCase()}`;
  return (
    <View className="flex-row items-center gap-2 self-stretch">
      <View className="flex-1 gap-1">
        <Text className="font-bodyStrong text-small text-ink">{label}</Text>
        <Text className={`font-body text-body ${value ? 'text-ink' : 'text-inkSoft'}`}>
          {value || placeholder}
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={editLabel}
        onPress={onEdit}
        hitSlop={4}
        style={{ width: sizes.touch }}
        className="min-h-touch items-center justify-center rounded-full"
        {...hoverTitle(editLabel)}
      >
        <Ionicons name="pencil" size={20} color={colors.raspberry} />
      </Pressable>
    </View>
  );
}
