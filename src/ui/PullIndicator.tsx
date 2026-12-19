import { ActivityIndicator, View } from 'react-native';

import { useColors } from '@/design/ThemeProvider';
import { useMotion } from '@/design/MotionProvider';

import { pullStatusLabel, type PullState } from './pullRefresh';

/**
 * Web pull-to-refresh indicator (native uses the system RefreshControl). Spinner only, like
 * the native one; the state is announced through the label and live region. With reduced
 * motion it stays put instead of following the finger.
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
      <View className="h-touch w-touch items-center justify-center rounded-pill border border-hairline bg-surface">
        {/* Shadow-free pill: the border carries the edge in both color schemes. */}
        <ActivityIndicator
          size="small"
          color={colors.raspberry}
          animating={state.phase === 'refreshing' && !reduced}
        />
      </View>
    </View>
  );
}
