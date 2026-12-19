import Ionicons from '@expo/vector-icons/Ionicons';
import { ActivityIndicator, View } from 'react-native';

import { useColors } from '@/design/ThemeProvider';
import { useMotion } from '@/design/MotionProvider';

import { pullProgress, pullStatusLabel, type PullState } from './pullRefresh';

/**
 * Web pull-to-refresh indicator (native uses the system RefreshControl). While pulling it is
 * an arrow that turns as the pull arms; once refreshing it becomes a spinner. No visible text:
 * the state is announced through the label and live region. With reduced motion it stays put
 * and the arrow does not turn.
 */
export function PullIndicator({ state }: { state: PullState }) {
  const colors = useColors();
  const { reduced } = useMotion();
  const label = pullStatusLabel(state.phase);
  if (!label) return null;

  const turn = reduced ? 0 : pullProgress(state.distance) * 360;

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
        {state.phase === 'refreshing' ? (
          <ActivityIndicator size="small" color={colors.raspberry} animating={!reduced} />
        ) : (
          <Ionicons
            name="arrow-down"
            size={22}
            color={colors.raspberry}
            style={{ transform: [{ rotate: `${turn}deg` }] }}
          />
        )}
      </View>
    </View>
  );
}
