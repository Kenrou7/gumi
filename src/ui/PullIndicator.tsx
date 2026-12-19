import { ActivityIndicator, Text, View } from 'react-native';

import { useColors } from '@/design/ThemeProvider';
import { useMotion } from '@/design/MotionProvider';

import { pullStatusLabel, type PullState } from './pullRefresh';

/**
 * Web pull-to-refresh indicator (native uses the system RefreshControl). The text always
 * says what is happening, so the spinner is never the only signal; with reduced motion
 * it stays put instead of following the finger.
 */
export function PullIndicator({ state }: { state: PullState }) {
  const colors = useColors();
  const { reduced } = useMotion();
  const label = pullStatusLabel(state.phase);
  if (!label) return null;

  return (
    <View
      pointerEvents="none"
      accessibilityLabel={label}
      accessibilityLiveRegion="polite"
      className="absolute inset-x-0 top-0 z-10 items-center"
      style={{ transform: [{ translateY: reduced ? 8 : state.distance - 36 }] }}
    >
      <View className="min-h-touch flex-row items-center gap-2 rounded-pill border border-hairline bg-surface px-4 py-2">
        {/* Shadow-free pill: the border carries the edge in both color schemes. */}
        <ActivityIndicator
          size="small"
          color={colors.raspberry}
          animating={state.phase === 'refreshing' && !reduced}
        />
        <Text className="font-bodyStrong text-small text-ink">{label}</Text>
      </View>
    </View>
  );
}
