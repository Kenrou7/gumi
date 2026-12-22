import { Pressable, Text, View } from 'react-native';

import { sizes } from '@/design/tokens';
import { GummyBlob } from '@/ui/GummyBlob';

type Props = { onPress: () => void };

/** GummyBlob is 0.72 times as tall as it is wide. */
const BLOB_HEIGHT = Math.round(sizes.navLogo * 0.72);

/**
 * The brand at the top of the side rail: the blob with "Gumi" written inside, centered in the rail;
 * taps lead to the account's home.
 */
export function NavLogo({ onPress }: Props) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel="Gumi"
      onPress={onPress}
      className="min-h-touch items-center justify-center self-center"
    >
      {/* Fixed box with the blob behind: the word stays in the flow, so the box centers it both ways. */}
      <View
        className="items-center justify-center"
        style={{ width: sizes.navLogo, height: BLOB_HEIGHT }}
      >
        <View className="absolute inset-0 items-center justify-center">
          <GummyBlob size={sizes.navLogo} />
        </View>
        {/* text-white is the on-accent color: white in light mode, dark ink in dark mode. */}
        <Text aria-hidden className="text-center font-display text-title text-white">
          Gumi
        </Text>
      </View>
    </Pressable>
  );
}
