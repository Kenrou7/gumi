import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, Text, View } from 'react-native';

import { useColors } from '@/design/ThemeProvider';

type CreditsPillProps = {
  credits: number;
  /** Shown only when the student can buy now; without it the pill is just the balance. */
  onBuy?: () => void;
};

/** "Tus créditos: 2 · Comprar" in one pill; with none left it says so in words, not only color. */
export function CreditsPill({ credits, onBuy }: CreditsPillProps) {
  const colors = useColors();
  const empty = credits === 0;
  const text = empty ? 'Sin créditos' : `Tus créditos: ${credits}`;
  return (
    <View
      className={`flex-row items-center gap-2 self-start rounded-pill pl-3 ${empty ? 'bg-lemonSoft' : 'bg-raspberrySoft'} ${onBuy ? 'pr-1' : 'pr-3'}`}
    >
      <Ionicons
        name={empty ? 'alert-circle-outline' : 'ticket-outline'}
        size={18}
        color={empty ? colors.lemon : colors.raspberry}
        accessible={false}
      />
      <Text accessibilityLabel={text} className="font-bodyBold text-caption text-ink">
        {text}
      </Text>
      {onBuy ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Comprar"
          onPress={onBuy}
          className="min-h-touch justify-center px-3"
        >
          <Text className="font-bodyBold text-caption text-raspberry underline">Comprar</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
