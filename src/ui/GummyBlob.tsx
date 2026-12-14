import { View } from 'react-native';

import { useColors } from '@/design/ThemeProvider';
import type { ColorToken } from '@/design/tokens';

type GummyBlobProps = {
  size?: number;
  color?: ColorToken;
};

/**
 * The brand shape: a lopsided jelly drop. Decorative only, hidden from screen readers.
 * Corner radii are proportional so the silhouette holds at any size.
 */
export function GummyBlob({ size = 96, color = 'raspberry' }: GummyBlobProps) {
  const colors = useColors();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
      style={{
        width: size,
        height: size * 0.72,
        backgroundColor: colors[color],
        borderTopLeftRadius: size * 0.5,
        borderTopRightRadius: size * 0.42,
        borderBottomLeftRadius: size * 0.32,
        borderBottomRightRadius: size * 0.55,
        transform: [{ rotate: '-6deg' }],
      }}
    />
  );
}
