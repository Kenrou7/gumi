import { Text, View } from 'react-native';

import type { ColorToken } from '@/design/tokens';

import { Button } from './Button';
import { GummyBlob } from './GummyBlob';

type EmptyStateProps = {
  title: string;
  body: string;
  /** An empty screen is an invitation to act: offer the next step when there is one. */
  action?: { label: string; onPress: () => void };
  flavor?: ColorToken;
};

export function EmptyState({ title, body, action, flavor = 'lemonSoft' }: EmptyStateProps) {
  return (
    <View className="items-center gap-4 self-stretch px-6 py-10">
      <GummyBlob size={88} color={flavor} />
      <Text accessibilityRole="header" className="text-center font-heading text-title text-ink">
        {title}
      </Text>
      <Text className="max-w-measure text-center font-body text-body text-inkSoft">{body}</Text>
      {action ? (
        // Button aligns itself to the start; the wrapper centers it under the text.
        <View className="items-center">
          <Button label={action.label} onPress={action.onPress} variant="secondary" />
        </View>
      ) : null}
    </View>
  );
}
