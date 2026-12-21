import { Pressable, Text } from 'react-native';

import { GummyBlob } from '@/ui/GummyBlob';

type Props = { onPress: () => void };

/** The brand at the top of the side rail (blob + wordmark); taps lead to the account's home. */
export function NavLogo({ onPress }: Props) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel="Gumi"
      onPress={onPress}
      className="min-h-touch flex-row items-center gap-2 px-3 self-start"
    >
      <GummyBlob size={32} />
      <Text aria-hidden className="font-display text-title text-raspberry">
        Gumi
      </Text>
    </Pressable>
  );
}
