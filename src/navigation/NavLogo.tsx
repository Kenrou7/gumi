import { Pressable, Text, View } from 'react-native';

import { GummyBlob } from '@/ui/GummyBlob';

type Props = { onPress: () => void };

const BLOB_WIDTH = 96;

/** The brand at the top of the side rail: the blob with "Gumi" written inside; taps lead to the account's home. */
export function NavLogo({ onPress }: Props) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel="Gumi"
      onPress={onPress}
      className="min-h-touch items-center justify-center self-start px-3"
    >
      <View className="items-center justify-center">
        <GummyBlob size={BLOB_WIDTH} />
        {/* text-white is the on-accent color: white in light mode, dark ink in dark mode. */}
        <Text aria-hidden className="absolute font-display text-title text-white">
          Gumi
        </Text>
      </View>
    </Pressable>
  );
}
