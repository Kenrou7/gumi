import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { layout } from '@/design/tokens';

/** Page container: lavender canvas, scrollable, content capped at a comfortable width. */
export function Screen({ children }: { children: ReactNode }) {
  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-canvas">
      <ScrollView contentContainerClassName="grow items-center px-5 pb-12 pt-6">
        <View className="w-full gap-5" style={{ maxWidth: layout.maxContentWidth }}>
          {children}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
