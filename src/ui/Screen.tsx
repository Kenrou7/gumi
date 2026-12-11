import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { layout } from '@/design/tokens';

type ScreenProps = {
  children: ReactNode;
  /** Optional bar above the content (e.g. the public pages' navigation). */
  top?: ReactNode;
};

/** Page container: lavender canvas, scrollable, content capped at a comfortable width. */
export function Screen({ children, top }: ScreenProps) {
  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-canvas">
      <ScrollView contentContainerClassName="grow items-center px-5 pb-12 pt-6">
        <View className="w-full gap-5" style={{ maxWidth: layout.maxContentWidth }}>
          {top}
          {children}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
