import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, Text, View } from 'react-native';

import { useColors } from '@/design/ThemeProvider';

import { tagDisplayName } from './tagLogic';

type Props = { tag: string; onClear: () => void };

/** The tag Explorar is filtered by, with a way to take it off. */
export function ActiveTag({ tag, onClear }: Props) {
  const colors = useColors();
  const label = `Quitar el filtro de la etiqueta ${tagDisplayName(tag)}`;
  return (
    <View className="flex-row flex-wrap items-center gap-2">
      <Text className="font-body text-small text-inkSoft">Etiqueta:</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={onClear}
        className="min-h-touch flex-row items-center gap-2 rounded-pill border-2 border-raspberry bg-raspberry px-4"
        {...({ title: label } as object)}
      >
        <Text className="font-bodyStrong text-small text-white">{tagDisplayName(tag)}</Text>
        <Ionicons name="close" size={18} color={colors.white} />
      </Pressable>
    </View>
  );
}
