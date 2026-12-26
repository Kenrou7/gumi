import Ionicons from '@expo/vector-icons/Ionicons';
import { Text, View } from 'react-native';

import { useColors } from '@/design/ThemeProvider';

/** "Tus créditos: 2" in a small pill; with none left it says so in words, not only color. */
export function CreditsPill({ credits }: { credits: number }) {
  const colors = useColors();
  const empty = credits === 0;
  const text = empty ? 'Sin créditos' : `Tus créditos: ${credits}`;
  return (
    <View
      className={`flex-row items-center gap-2 self-start rounded-pill px-3 py-1 ${empty ? 'bg-lemonSoft' : 'bg-raspberrySoft'}`}
    >
      <Ionicons
        name={empty ? 'alert-circle-outline' : 'ticket-outline'}
        size={16}
        color={empty ? colors.lemon : colors.raspberry}
        accessible={false}
      />
      <Text accessibilityLabel={text} className="font-bodyBold text-caption text-ink">
        {text}
      </Text>
    </View>
  );
}
